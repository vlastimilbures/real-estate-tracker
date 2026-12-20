// Native menu language: sends the labels of the app's own menu items to the
// `set_menu_labels` command (src-tauri/src/menu.rs). Fire-and-forget: a refused label
// leaves the previous text, and the menu still works.
import { call } from "./commands";

export interface NativeMenuLabels {
  about: string;
  settings: string;
  newProperty: string;
  importCsv: string;
  exportBackup: string;
  sidebar: string;
  lens: string;
  guide: string;
  pages: Record<string, string>;
}

export function setMenuLabels(labels: NativeMenuLabels): void {
  call("set_menu_labels", { labels }).catch(() => undefined);
}
