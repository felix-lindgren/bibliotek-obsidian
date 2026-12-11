import { Notice, Plugin, TFile } from "obsidian";
import { BibliotekApiClient } from "./api";
import { BibliotekSettingTab } from "./settings";
import { BookSearchModal } from "./modals";
import { BookNoteManager } from "./notes";
import { renderTemplate } from "./templates";
import { BibliotekSettings, Book, DEFAULT_SETTINGS } from "./types";

export default class BibliotekPlugin extends Plugin {
	settings!: BibliotekSettings;
	api!: BibliotekApiClient;
	noteManager!: BookNoteManager;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.api = new BibliotekApiClient(() => this.settings);
		this.noteManager = new BookNoteManager(
			this.app,
			this.api,
			() => this.settings,
			async (ts) => {
				this.settings.lastSyncTimestamp = ts;
				await this.saveSettings();
			},
		);

		this.addRibbonIcon("book-open", "Search Bibliotek-DB", () => this.openBookNote());

		this.addCommand({
			id: "search-open-book",
			name: "Search book and open/create its note",
			callback: () => this.openBookNote(),
		});

		this.addCommand({
			id: "search-insert-link",
			name: "Search book and insert link to its note",
			editorCallback: (editor, ctx) => {
				const sourcePath = ctx.file?.path ?? "";
				new BookSearchModal(this.app, this.api, async (book) => {
					try {
						const { file } = await this.noteManager.upsertBookNote(book);
						const link = this.app.fileManager.generateMarkdownLink(file, sourcePath);
						editor.replaceSelection(link);
					} catch (e) {
						this.fail("Could not insert link", e);
					}
				}).open();
			},
		});

		this.addCommand({
			id: "search-insert-citation",
			name: "Search book and insert citation",
			editorCallback: (editor) => {
				new BookSearchModal(this.app, this.api, (book) => {
					editor.replaceSelection(renderTemplate(this.settings.citationTemplate, book));
				}).open();
			},
		});

		this.addCommand({
			id: "refresh-existing-books",
			name: "Refresh existing book notes from Bibliotek",
			callback: () => void this.noteManager.refreshExistingNotes(),
		});

		this.addCommand({
			id: "refresh-all-existing-books",
			name: "Force refresh all existing book notes from Bibliotek",
			callback: () => void this.noteManager.refreshExistingNotes({ full: true }),
		});

		this.addCommand({
			id: "refresh-active-book",
			name: "Refresh current book note from Bibliotek",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || !this.noteManager.getBookId(file)) return false;
				if (!checking) void this.refreshActiveBook(file);
				return true;
			},
		});

		this.addSettingTab(new BibliotekSettingTab(this.app, this));
	}

	private openBookNote(): void {
		new BookSearchModal(this.app, this.api, async (book: Book) => {
			try {
				const { file, created } = await this.noteManager.upsertBookNote(book);
				const leaf = this.app.workspace.getLeaf(false);
				await leaf.openFile(file);
				if (created) new Notice(`Created note for "${book.title}"`);
			} catch (e) {
				this.fail("Could not open book note", e);
			}
		}).open();
	}

	private async refreshActiveBook(file: TFile): Promise<void> {
		const id = this.noteManager.getBookId(file);
		if (!id) return;
		try {
			const book = await this.api.getBook(id);
			await this.noteManager.applyBookFrontmatter(file, book);
			new Notice(`Refreshed "${book.title}"`);
		} catch (e) {
			this.fail("Could not refresh book", e);
		}
	}

	private fail(msg: string, e: unknown): void {
		console.error(`Bibliotek: ${msg}`, e);
		new Notice(`Bibliotek: ${msg}: ${(e as Error).message}`, 8000);
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
