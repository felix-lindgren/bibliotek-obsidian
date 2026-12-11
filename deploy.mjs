import { copyFileSync, existsSync, mkdirSync, readFileSync } from "fs";
import { join } from "path";

function readEnvFile(key) {
	if (!existsSync(".env")) return undefined;
	for (const line of readFileSync(".env", "utf8").split("\n")) {
		const m = line.match(/^\s*(?:export\s+)?([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
		if (m && m[1] === key) return m[2].replace(/^(['"])(.*)\1$/, "$2");
	}
	return undefined;
}

const vault = process.env.VAULT_DIR || readEnvFile("VAULT_DIR");
if (!vault) {
	console.error(
		'VAULT_DIR is not set. Add VAULT_DIR="/path/to/your/vault" to .env or pass it as an environment variable.',
	);
	process.exit(1);
}
if (!existsSync(vault)) {
	console.error(`VAULT_DIR does not exist: ${vault}`);
	process.exit(1);
}

const { id } = JSON.parse(readFileSync("manifest.json", "utf8"));
const target = join(vault, ".obsidian", "plugins", id);
mkdirSync(target, { recursive: true });
for (const f of ["main.js", "manifest.json", "styles.css"]) {
	copyFileSync(f, join(target, f));
}
console.log(`Deployed to ${target}`);
console.log("Reload the plugin in Obsidian (toggle it off/on, or run 'Reload app without saving').");
