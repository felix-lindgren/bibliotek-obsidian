import { requestUrl } from "obsidian";
import { Book, BibliotekSettings, StatsResponse } from "./types";

const PAGE_SIZE = 500;

export class BibliotekApiClient {
	constructor(private getSettings: () => BibliotekSettings) {}

	private async request<T>(path: string): Promise<T> {
		const s = this.getSettings();
		const base = s.apiBaseUrl.trim().replace(/\/+$/, "");
		const headers: Record<string, string> = { Accept: "application/json" };
		if (s.cfClientId.trim() && s.cfClientSecret.trim()) {
			headers["CF-Access-Client-Id"] = s.cfClientId.trim();
			headers["CF-Access-Client-Secret"] = s.cfClientSecret.trim();
		}

		const resp = await requestUrl({
			url: `${base}${path}`,
			method: "GET",
			headers,
			throw: false,
		});

		const contentType = (
			Object.entries(resp.headers).find(
				([k]) => k.toLowerCase() === "content-type",
			)?.[1] ?? ""
		).toLowerCase();
		if (
			resp.status === 401 ||
			resp.status === 403 ||
			contentType.includes("text/html")
		) {
			throw new Error(
				"Access denied. Check your Cloudflare Access Service Token credentials (Client ID / Secret) and that the Access policy allows service auth.",
			);
		}
		if (resp.status >= 400) {
			let detail = "";
			try {
				const body = resp.json as { detail?: unknown };
				if (body && body.detail != null) detail = String(body.detail);
			} catch {
				// ignore non-JSON error bodies
			}
			throw new Error(`HTTP ${resp.status}${detail ? `: ${detail}` : ""}`);
		}
		return resp.json as T;
	}

	getStats(): Promise<StatsResponse> {
		return this.request<StatsResponse>("/api/stats");
	}

	searchBooks(query: string, limit = 30): Promise<Book[]> {
		return this.request<Book[]>(
			`/api/books/search?q=${encodeURIComponent(query)}&limit=${limit}`,
		);
	}

	getBook(id: string): Promise<Book> {
		return this.request<Book>(`/api/books/${encodeURIComponent(id)}`);
	}

	listBooks(
		opts: { limit?: number; offset?: number; updatedSince?: number } = {},
	): Promise<Book[]> {
		const params = new URLSearchParams();
		params.set("limit", String(opts.limit ?? 100));
		params.set("offset", String(opts.offset ?? 0));
		if (opts.updatedSince != null) {
			params.set("updated_since", String(opts.updatedSince));
		}
		return this.request<Book[]>(`/api/books?${params.toString()}`);
	}

	async getAllBooks(
		opts: { updatedSince?: number; onProgress?: (fetched: number) => void } = {},
	): Promise<Book[]> {
		const all: Book[] = [];
		let offset = 0;
		for (;;) {
			const page = await this.listBooks({
				limit: PAGE_SIZE,
				offset,
				updatedSince: opts.updatedSince,
			});
			all.push(...page);
			opts.onProgress?.(all.length);
			if (page.length < PAGE_SIZE) break;
			offset += PAGE_SIZE;
		}
		return all;
	}
}
