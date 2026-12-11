import { Book } from "./types";

const FIELDS: (keyof Book)[] = [
	"id",
	"title",
	"author",
	"isbn",
	"sab",
	"shelf",
	"subject",
	"other",
];

export function renderTemplate(template: string, book: Book): string {
	let out = template;
	for (const field of FIELDS) {
		const value = book[field];
		out = out.split(`{{${field}}}`).join(value == null ? "" : String(value));
	}
	return out;
}

export function sanitizeFilename(name: string): string {
	let out = name
		// eslint-disable-next-line no-control-regex
		.replace(/[\u0000-\u001f\u007f]/g, "")
		.replace(/[\\/:*?"<>|#^[\]]/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.replace(/^[. ]+|[. ]+$/g, "");
	if (out.length > 180) out = out.slice(0, 180).trim();
	return out || "Untitled";
}
