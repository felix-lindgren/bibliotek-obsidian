import { App, Notice, TFile, normalizePath } from "obsidian";
import { BibliotekApiClient } from "./api";
import { renderTemplate, sanitizeFilename } from "./templates";
import { BibliotekSettings, Book } from "./types";

export class BookNoteManager {
	private syncing = false;

	constructor(
		private app: App,
		private api: BibliotekApiClient,
		private getSettings: () => BibliotekSettings,
		private saveLastSync: (timestamp: number) => Promise<void>,
	) {}

	/** Read the book id from a note's frontmatter (always as a string). */
	getBookId(file: TFile): string | null {
		const key = this.getSettings().bookIdKey;
		const val = this.app.metadataCache.getFileCache(file)?.frontmatter?.[key];
		return val == null || val === "" ? null : String(val);
	}

	buildBookIdIndex(): Map<string, TFile> {
		const index = new Map<string, TFile>();
		for (const file of this.app.vault.getMarkdownFiles()) {
			const id = this.getBookId(file);
			if (id != null) index.set(id, file);
		}
		return index;
	}

	findNoteByBookId(bookId: string): TFile | null {
		const wanted = String(bookId);
		for (const file of this.app.vault.getMarkdownFiles()) {
			if (this.getBookId(file) === wanted) return file;
		}
		return null;
	}

	async ensureFolder(folderPath: string): Promise<void> {
		const normalized = normalizePath(folderPath);
		if (!normalized || normalized === "/") return;
		let current = "";
		for (const part of normalized.split("/")) {
			current = current ? `${current}/${part}` : part;
			if (!this.app.vault.getAbstractFileByPath(current)) {
				await this.app.vault.createFolder(current);
			}
		}
	}

	async applyBookFrontmatter(file: TFile, book: Book): Promise<void> {
		const key = this.getSettings().bookIdKey;
		await this.app.fileManager.processFrontMatter(file, (fm) => {
			fm[key] = String(book.id);
			fm.title = book.title;
			fm.author = book.author;
			const optional: Record<string, string | null> = {
				isbn: book.isbn,
				sab: book.sab,
				shelf: book.shelf,
				subject: book.subject,
				other: book.other,
			};
			for (const [name, value] of Object.entries(optional)) {
				if (value != null && value !== "") fm[name] = value;
			}
		});
	}

	async upsertBookNote(
		book: Book,
		index?: Map<string, TFile>,
	): Promise<{ file: TFile; created: boolean }> {
		const id = String(book.id);
		const existing = index?.get(id) ?? this.findNoteByBookId(id);
		if (existing) {
			await this.applyBookFrontmatter(existing, book);
			index?.set(id, existing);
			return { file: existing, created: false };
		}

		const s = this.getSettings();
		const folder = s.booksFolder.trim();
		if (folder) await this.ensureFolder(folder);

		const name = sanitizeFilename(renderTemplate(s.filenameTemplate, book));
		const build = (n: string) => normalizePath(folder ? `${folder}/${n}.md` : `${n}.md`);
		let path = build(name);
		if (this.app.vault.getAbstractFileByPath(path)) {
			path = build(`${name} (${sanitizeFilename(id)})`);
		}

		const file = await this.app.vault.create(path, renderTemplate(s.noteBodyTemplate, book));
		await this.applyBookFrontmatter(file, book);
		index?.set(id, file);
		return { file, created: true };
	}

	/**
	 * Refresh the frontmatter of book notes that already exist in the vault.
	 * Never creates files.
	 */
	async refreshExistingNotes(opts: { full?: boolean } = {}): Promise<void> {
		if (this.syncing) {
			new Notice("Bibliotek: a refresh is already running.");
			return;
		}
		const index = this.buildBookIdIndex();
		if (index.size === 0) {
			new Notice("Bibliotek: no book notes found in vault.");
			return;
		}

		this.syncing = true;
		const progress = new Notice("Bibliotek: refreshing book notes…", 0);
		let updated = 0;
		let missing = 0;
		let failed = 0;
		let maxTimestamp = 0;
		const track = (book: Book) => {
			maxTimestamp = Math.max(maxTimestamp, book.updated_at ?? book.created_at ?? 0);
		};
		const apply = async (file: TFile, book: Book) => {
			try {
				await this.applyBookFrontmatter(file, book);
				updated++;
			} catch (e) {
				failed++;
				console.error("Bibliotek: failed to update note", file.path, e);
			}
		};

		try {
			const since = this.getSettings().lastSyncTimestamp;
			const onProgress = (n: number) =>
				progress.setMessage(`Bibliotek: fetched ${n} books…`);

			if (!opts.full && since != null) {
				// Only books changed since the last refresh
				const books = await this.api.getAllBooks({ updatedSince: since, onProgress });
				for (const book of books) {
					track(book);
					const file = index.get(String(book.id));
					if (file) await apply(file, book);
				}
			} else if (index.size <= 50) {
				// Few notes: look each one up directly
				const entries = [...index.entries()];
				for (let i = 0; i < entries.length; i += 5) {
					progress.setMessage(
						`Bibliotek: refreshing ${Math.min(i + 5, entries.length)}/${entries.length}…`,
					);
					await Promise.all(
						entries.slice(i, i + 5).map(async ([id, file]) => {
							try {
								const book = await this.api.getBook(id);
								track(book);
								await apply(file, book);
							} catch (e) {
								if ((e as Error).message.startsWith("HTTP 404")) {
									missing++;
								} else {
									failed++;
									console.error("Bibliotek: failed to fetch book", id, e);
								}
							}
						}),
					);
				}
			} else {
				// Many notes: cheaper to page through the whole catalog once
				const books = await this.api.getAllBooks({ onProgress });
				const seen = new Set<string>();
				for (const book of books) {
					track(book);
					const id = String(book.id);
					const file = index.get(id);
					if (file) {
						seen.add(id);
						await apply(file, book);
					}
				}
				missing = index.size - seen.size;
			}

			if (failed === 0) {
				const ts = maxTimestamp > 0 ? maxTimestamp - 1 : Math.floor(Date.now() / 1000);
				// Never move the marker backwards (e.g. empty incremental result)
				if (opts.full || since == null || ts > since) await this.saveLastSync(ts);
			}

			progress.hide();
			new Notice(
				`Bibliotek: checked ${index.size} book notes — ${updated} updated` +
					(missing ? `, ${missing} not found in library` : "") +
					(failed ? `, ${failed} failed (see console)` : "") +
					".",
				8000,
			);
		} catch (e) {
			progress.hide();
			new Notice(`Bibliotek refresh failed: ${(e as Error).message}`, 10000);
			console.error("Bibliotek refresh failed", e);
		} finally {
			this.syncing = false;
		}
	}
}
