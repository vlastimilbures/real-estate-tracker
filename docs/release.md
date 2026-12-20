# Releasing the macOS app

The app ships as an **ad-hoc-signed** Apple Silicon build (ADR 0009, ADR 0063): free, fine for the
owner's own Mac, no Apple Developer account. Minimum macOS 13. No App Sandbox (hardened
runtime only, ADR 0063).

**Prerequisite:** install the Rust target once, beforehand: `rustup target add aarch64-apple-darwin`.
The release step never downloads it; `scripts/release-macos.sh` stops with that command if the
target is missing.

## Checklist

1. **Back up the database** (Settings → Backup & Restore → Export backup), and keep a copy of
   the installed app you are replacing.
2. **Version bump** — `package.json` is the single source: `tauri.conf.json` reads it
   (`"version": "../package.json"`). Set the same number in `src-tauri/Cargo.toml`; the release
   script refuses to build if they differ.
3. **Release blockers** — the `Release blockers` list at the top of `Unreleased` in
   `CHANGELOG.md` says "None". If it lists anything, a feature is half-merged: do not release.
4. **Changelog** — move the `Unreleased` notes in `CHANGELOG.md` under the new version and
   date, and leave an empty `Release blockers` list ("None.") at the top of the new
   `Unreleased`. Open the new version with a `### Highlights` list: at most 8 plain-language
   bullets for the owner as a user, no ADR or issue numbers, each matching an entry below
   it. Once step 9 has created the tag's GitHub release, paste the Highlights as its release notes.
5. **Docs impact** — run the [docs impact checklist](README.md#docs-impact-checklist) over
   everything since the last release, and update the documents in this release, not later.
6. **Build, sign, verify** — merge the release commit (steps 2, 4 and 5) to `main` through a
   pull request and wait until CI on `main` passes. Then, on an up-to-date `main`, run
   `scripts/release-macos.sh`. It refuses uncommitted changes, so the build is the commit you
   tag in step 9. It runs
   `pnpm check:release` (the `pnpm check` gates in [CONTRIBUTING.md](../CONTRIBUTING.md#checks)
   plus the two dependency audits), then
   `pnpm tauri build --target aarch64-apple-darwin`, and verifies the result:
   - no sql.js in the frontend bundle (it is for E2E only);
   - `codesign --verify --deep --strict --verbose=2` passes;
   - `Signature=adhoc` and the `runtime` (hardened runtime) flag are present;
   - the binary is `arm64` only and `LSMinimumSystemVersion` is `13.0`.

   Artefacts: `src-tauri/target/aarch64-apple-darwin/release/bundle/macos/Real Estate Tracker.app`
   and `…/bundle/dmg/Real Estate Tracker_<version>_aarch64.dmg` (the script picks it by version
   and prints its SHA-256).

7. **Install and smoke-test** — open the dmg, drag the app to Applications, open it. Check:
   the data is there; it works with Wi-Fi off; no light flash on start in dark mode; an export
   saves; the window reopens where you left it.
8. **Check the timing budgets** (ADR 0066, ADR 0233) — quit the app, then start it from
   Terminal with timing on:

   ```sh
   RTRACKER_PERF=1 "/Applications/Real Estate Tracker.app/Contents/MacOS/real-estate-tracker"
   ```

   Terminal shows one `perf …` line per measure and milestone. Check that
   `dashboard-rendered since_start_ms=…` is at most 2000 (cold start). Then, after changing
   one assumption, open the Dashboard; `edit-saved` + `engine-recompute` + `dashboard-render`
   (`measure_ms=…`) is at most 250. Quit with ⌘Q. Started from the Finder or the Dock, the
   app measures nothing.

9. **Tag** — `git tag v<version>` on the commit you built in step 6, and push the tag. The
   `Release (macOS)` workflow then runs two jobs. `bundle` builds and verifies the bundle on
   a macOS runner with a read-only token (the checkout does not keep it) and uploads the app
   and dmg as a workflow artifact. `publish` holds the only write token: it checks out no
   code, downloads that artifact and attaches the dmg to the tag's GitHub release (creating
   the release if needed). So a compromised build dependency cannot replace release assets
   or push tags. A manual dispatch from a branch only builds; dispatched on a `v*` tag it
   also publishes. The workflow skips the checks, trusting the green CI on `main` from
   step 6. It fails if the tag is not `v` + the `package.json` version or not on `main`, and
   it never replaces a dmg the release already has: delete that asset by hand first to
   rebuild.

The script never launches the app and never touches the database.

### Who owns what

Moved to the [documentation map](README.md#who-owns-what).

## Gatekeeper on another Mac

An ad-hoc signature is not trusted by Gatekeeper, so a copy downloaded or moved to another Mac
is blocked on first open ("cannot be opened because Apple cannot check it…"). To allow it:

- **macOS 15 and later:** open the app once (it is blocked), then go to **System Settings →
  Privacy & Security**, scroll to Security, click **Open Anyway** next to the app's message and
  confirm with your password.
- **macOS 13–14:** Control-click the app in Finder → **Open** → **Open**.

On the Mac that built it, the app opens normally (no quarantine attribute).

## Where the app keeps data

The locations, file modes and WAL notes are in
[Data safety: where your data lives](data-safety.md#where-your-data-lives); encryption at
rest is on the [roadmap](roadmap.md).

**Migration support.** A release upgrades every database at version 8 or later, that is,
last opened with 1.4.0 or later (ADR 0230; the user-facing text is in
[Which databases upgrade](data-safety.md#before-upgrading)). An older one is refused
unchanged with a message to open it once with 1.5.0 first, so keep the 1.5.0 dmg on its
GitHub release. The step list is `src/data/migrations/`: the version 8 baseline
(`baseline.ts`), then one step per later version (`steps.ts`).

## Security posture

- The webview gets only the permissions in `src-tauri/capabilities/default.json`: listening
  for native-menu events, the SQL plugin's load and select, and the app's own commands.
  There is no fs, dialog, shell, http, opener or updater permission; file dialogs and file
  writes happen in Rust (`src-tauri/src/fs_atomic.rs` and `src-tauri/src/commands/`).
- A strict CSP (`tauri.conf.json` → `app.security.csp`) allows only the app's own scripts and
  styles and IPC; there are no remote origins. A navigation guard (`src-tauri/src/nav.rs`)
  refuses any navigation away from the app.
- Devtools are not compiled into release builds (no `devtools` cargo feature).
- The webview keeps `sql:allow-load` and `sql:allow-select` (ADR 0064). Every write goes
  through the app's own commands (`db_execute`, `db_transaction`), so the plugin's
  `execute` is not granted (ADR 0270). The webview can still run any SQL, including
  `ATTACH DATABASE` to any path the user can write, through those commands and the
  plugin's `select`. That is accepted because no remote content can run in it. The app's
  `execute` wrapper refuses transaction control, a tripwire against mistakes, not a
  security guard (ADR 0175 §7). An `ATTACH` deny, with the remaining reads moved off the
  plugin, is deferred until a sqlx upgrade is forced (ADR 0175 left it out of scope); the
  [roadmap](roadmap.md#security-and-platform) tracks it.

### Manual check: an outside request is blocked

In a dev build (`pnpm tauri dev`, devtools available via right-click → Inspect), run in the
console:

```js
fetch("https://example.com").then(
  () => console.log("NOT BLOCKED"),
  (e) => console.log("blocked:", e.message),
);
```

Expected: `blocked: …` and a CSP `connect-src` violation in the console.

## Optional: Developer ID signing and notarisation

Not used today (ADR 0009). With an Apple Developer account, Tauri signs and notarises during
`tauri build` from environment variables — nothing is committed:

| Variable                 | Value                                                               |
| ------------------------ | ------------------------------------------------------------------- |
| `APPLE_SIGNING_IDENTITY` | `Developer ID Application: <Name> (<TEAMID>)` (from your keychain)  |
| `APPLE_API_ISSUER`       | App Store Connect API issuer ID                                     |
| `APPLE_API_KEY`          | App Store Connect API key ID                                        |
| `APPLE_API_KEY_PATH`     | Path to the downloaded `AuthKey_<KEYID>.p8` (keep outside the repo) |

Set `bundle.macOS.signingIdentity` back to `null` (the env var then wins) or to the identity,
build, then verify:

```sh
spctl -a -vvv -t exec "Real Estate Tracker.app"          # accepted, source=Notarized Developer ID
spctl -a -vvv -t open --context context:primary-signature "Real Estate Tracker_<v>_aarch64.dmg"
xcrun stapler validate "Real Estate Tracker.app"
```

Never commit certificates, `.p8` keys or passwords.
