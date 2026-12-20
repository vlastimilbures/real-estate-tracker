# Security policy

Real Estate Tracker is an offline desktop app: it makes no network calls and keeps all data in
local files readable only by your user
([where the data lives](docs/data-safety.md#where-your-data-lives)). Security issues are
still taken seriously — for example a way to make the webview load remote content, read files
outside the app's folder, or corrupt a database through a crafted CSV or backup file.

## Reporting a vulnerability

Please **do not open a public issue**. Report it privately through
[GitHub security advisories](https://github.com/vlastimilbures/real-estate-tracker/security/advisories/new)
with steps to reproduce and the app version (menu **Real Estate Tracker → About Real Estate
Tracker**).

You can expect an acknowledgement within a week. Fixes ship in the next release, and the
advisory is published once a fixed version is available.

## Supported versions

Only the latest release receives fixes.

## Security model

**Scope.** One user on their own Mac, offline. The app guards against content that tries to
take it off its own pages or out of its folder: a remote page, a stray link, a crafted CSV or
backup file. Other users of the Mac are kept out by the file modes.

- **Offline, enforced.** A strict Content Security Policy (`src-tauri/tauri.conf.json` →
  `app.security.csp`) allows only the app's own scripts, styles and IPC: there are no remote
  origins. A navigation guard (`src-tauri/src/nav.rs`) refuses any navigation away from the
  app's own pages.
- **Least privilege.** The webview gets only the permissions in
  `src-tauri/capabilities/default.json`: native-menu events, the SQL plugin's `load` and
  `select`, and the app's own commands. There is no fs, dialog, shell, http, opener or
  updater permission. File dialogs and file writes run in Rust (`src-tauri/src/fs_atomic.rs`,
  `src-tauri/src/commands/`), so the webview never passes a file path (ADR 0064).
- **Accepted risk: the webview can run any SQL.** Every write goes through the app's own
  commands (`db_execute`, `db_transaction`); the plugin's `execute` is not granted
  (ADR 0270). The webview can still run any SQL through those commands and the plugin's
  `select`, `ATTACH DATABASE` to any path the user can write included. This is accepted
  because no remote content can run in the webview (ADR 0064). The app's `execute` wrapper
  refuses transaction control, a tripwire against mistakes, not a security guard
  (ADR 0175 §7). An `ATTACH` deny, with the remaining reads moved off the plugin, is
  deferred until a sqlx upgrade is forced (ADR 0175 left it out of scope); the
  [roadmap](docs/roadmap.md#security-and-platform) tracks it.
- **No devtools in release builds.** The `devtools` cargo feature is not enabled, so release
  builds cannot open the inspector.
- **No encryption at rest.** The database, backups and log are private to your user
  (`0700` folders, `0600` files) but not encrypted; FileVault protects the disk as a whole.
  See [data safety](docs/data-safety.md#where-your-data-lives).

### Manual check: an outside request is blocked

In a dev build (`pnpm tauri dev`, devtools via right-click → Inspect), run in the console:

```js
fetch("https://example.com").then(
  () => console.log("NOT BLOCKED"),
  (e) => console.log("blocked:", e.message),
);
```

Expected: `blocked: …` and a CSP `connect-src` violation in the console.
