export interface Book {
	id: string;
	title: string;
	author: string;
	isbn: string | null;
	sab: string | null;
	shelf: string | null;
	subject: string | null;
	other: string | null;
	created_at: number | null;
	updated_at: number | null;
}

export interface StatsResponse {
	total_books: number;
	database_path: string;
}

export interface BibliotekSettings {
	apiBaseUrl: string;
	cfClientId: string;
	cfClientSecret: string;
	booksFolder: string;
	filenameTemplate: string;
	bookIdKey: string;
	noteBodyTemplate: string;
	citationTemplate: string;
	lastSyncTimestamp: number | null;
}

export const DEFAULT_SETTINGS: BibliotekSettings = {
	apiBaseUrl: "https://api-bibliotek.felix-lindgren.se",
	cfClientId: "",
	cfClientSecret: "",
	booksFolder: "Books",
	filenameTemplate: "{{title}}",
	bookIdKey: "bibliotek_id",
	noteBodyTemplate:
		"# {{title}}\n\n**Author:** {{author}}\n**Shelf:** {{shelf}}\n\n## Notes\n",
	citationTemplate: "**{{title}}** — {{author}} (Shelf: {{shelf}})",
	lastSyncTimestamp: null,
};
