import { App, SuggestModal } from "obsidian";
import { BibliotekApiClient } from "./api";
import { Book } from "./types";

export class BookSearchModal extends SuggestModal<Book> {
	private timer: number | null = null;
	private requestId = 0;
	private lastResults: Book[] = [];
	private recentBooks: Book[] | null = null;
	private pendingResolve: ((books: Book[]) => void) | null = null;

	constructor(
		app: App,
		private api: BibliotekApiClient,
		private onSelect: (book: Book) => void | Promise<void>,
		placeholder = "Search your library by title, author, ISBN or subject…",
	) {
		super(app);
		this.setPlaceholder(placeholder);
		this.limit = 30;
	}

	getSuggestions(query: string): Promise<Book[]> {
		const id = ++this.requestId;
		if (this.timer != null) {
			window.clearTimeout(this.timer);
			this.timer = null;
		}
		// Resolve the superseded promise so it doesn't hang
		this.pendingResolve?.(this.lastResults);
		this.pendingResolve = null;

		return new Promise<Book[]>((resolve) => {
			this.pendingResolve = resolve;
			this.timer = window.setTimeout(async () => {
				this.timer = null;
				this.pendingResolve = null;
				try {
					const q = query.trim();
					let results: Book[];
					if (!q) {
						if (!this.recentBooks) {
							this.recentBooks = await this.api.listBooks({ limit: 25 });
						}
						results = this.recentBooks;
					} else {
						results = await this.api.searchBooks(q, 30);
					}
					if (id === this.requestId) this.lastResults = results;
					resolve(id === this.requestId ? results : this.lastResults);
				} catch (e) {
					console.error("Bibliotek search failed", e);
					resolve(id === this.requestId ? [] : this.lastResults);
				}
			}, 250);
		});
	}

	renderSuggestion(book: Book, el: HTMLElement): void {
		el.createDiv({ cls: "bibliotek-suggestion-title", text: book.title });
		el.createDiv({ cls: "bibliotek-suggestion-author", text: book.author });
		const meta = el.createDiv({ cls: "bibliotek-suggestion-meta" });
		if (book.shelf) meta.createSpan({ cls: "bibliotek-badge", text: book.shelf });
		if (book.sab && book.sab !== book.shelf) {
			meta.createSpan({ cls: "bibliotek-badge", text: book.sab });
		}
		if (book.isbn) meta.createSpan({ text: book.isbn });
	}

	onChooseSuggestion(book: Book): void {
		void this.onSelect(book);
	}

	onClose(): void {
		if (this.timer != null) {
			window.clearTimeout(this.timer);
			this.timer = null;
		}
		this.pendingResolve?.(this.lastResults);
		this.pendingResolve = null;
		super.onClose();
	}
}
