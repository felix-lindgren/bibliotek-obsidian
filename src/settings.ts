import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type BibliotekPlugin from "./main";

export class BibliotekSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: BibliotekPlugin) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		const p = this.plugin;

		new Setting(containerEl).setName("Connection").setHeading();

		new Setting(containerEl)
			.setName("API base URL")
			.setDesc("Use http://localhost:8000 when running the API locally in dev mode.")
			.addText((t) =>
				t
					.setPlaceholder("https://api-bibliotek.felix-lindgren.se")
					.setValue(p.settings.apiBaseUrl)
					.onChange(async (v) => {
						p.settings.apiBaseUrl = v;
						await p.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("Cloudflare Access client ID")
			.setDesc("Service token ID (CF-Access-Client-Id). Leave empty for local dev.")
			.addText((t) =>
				t.setValue(p.settings.cfClientId).onChange(async (v) => {
					p.settings.cfClientId = v;
					await p.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Cloudflare Access client secret")
			.setDesc("Service token secret (CF-Access-Client-Secret). Stored in plain text in the plugin's data.json.")
			.addText((t) => {
				t.inputEl.type = "password";
				t.setValue(p.settings.cfClientSecret).onChange(async (v) => {
					p.settings.cfClientSecret = v;
					await p.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName("Test connection")
			.setDesc("Calls /api/stats with the settings above.")
			.addButton((b) =>
				b.setButtonText("Test").onClick(async () => {
					try {
						const stats = await p.api.getStats();
						new Notice(`Connected — ${stats.total_books} books in library.`);
					} catch (e) {
						new Notice(`Connection failed: ${(e as Error).message}`, 8000);
					}
				}),
			);

		new Setting(containerEl).setName("Book notes").setHeading();

		new Setting(containerEl)
			.setName("Books folder")
			.setDesc("Folder where new book notes are created. Leave empty for the vault root.")
			.addText((t) =>
				t.setValue(p.settings.booksFolder).onChange(async (v) => {
					p.settings.booksFolder = v;
					await p.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Filename template")
			.setDesc("Variables: {{id}} {{title}} {{author}} {{isbn}} {{sab}} {{shelf}} {{subject}} {{other}}")
			.addText((t) =>
				t.setValue(p.settings.filenameTemplate).onChange(async (v) => {
					p.settings.filenameTemplate = v;
					await p.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Frontmatter book ID key")
			.setDesc("Property used to link a note to a book. Changing it does not rewrite existing notes.")
			.addText((t) =>
				t.setValue(p.settings.bookIdKey).onChange(async (v) => {
					p.settings.bookIdKey = v.trim() || "bibliotek_id";
					await p.saveSettings();
				}),
			);

		const bodySetting = new Setting(containerEl)
			.setName("New note template")
			.setDesc("Body of newly created book notes. Same variables as the filename template.")
			.addTextArea((t) =>
				t.setValue(p.settings.noteBodyTemplate).onChange(async (v) => {
					p.settings.noteBodyTemplate = v;
					await p.saveSettings();
				}),
			);
		bodySetting.settingEl.addClass("bibliotek-setting-textarea");

		new Setting(containerEl)
			.setName("Citation template")
			.setDesc("Text inserted by the 'insert citation' command.")
			.addText((t) =>
				t.setValue(p.settings.citationTemplate).onChange(async (v) => {
					p.settings.citationTemplate = v;
					await p.saveSettings();
				}),
			);

		new Setting(containerEl).setName("Refresh existing notes").setHeading();

		const last = p.settings.lastSyncTimestamp;
		new Setting(containerEl)
			.setName("Last refresh marker")
			.setDesc(last ? new Date(last * 1000).toLocaleString() : "Never");

		new Setting(containerEl)
			.setName("Refresh existing book notes")
			.setDesc(
				"Updates the properties of book notes already in your vault with books changed since the last refresh. Never creates new notes.",
			)
			.addButton((b) =>
				b
					.setButtonText("Refresh")
					.setCta()
					.onClick(async () => {
						await p.noteManager.refreshExistingNotes();
						this.display();
					}),
			);

		new Setting(containerEl)
			.setName("Force refresh all existing notes")
			.setDesc("Re-fetch every book note in your vault regardless of the last refresh marker. Still never creates notes.")
			.addButton((b) =>
				b.setButtonText("Force refresh").onClick(async () => {
					await p.noteManager.refreshExistingNotes({ full: true });
					this.display();
				}),
			);
	}
}
