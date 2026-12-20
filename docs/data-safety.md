# Data safety & recovery

How to keep your portfolio data safe, how to restore it, and what to do if an upgrade or a
restore goes wrong. For what the figures mean, see
[Model assumptions & limitations](model-limitations.md).

## Where your data lives

- **On your Mac only.** The app works offline. It has no account, no cloud copy and no
  analytics, so no copy of your data exists anywhere else. If you lose the Mac and have no
  backup, you lose the data.
- **One folder.** Everything but the log is in one app folder:

  | What                                    | Location                                                                        |
  | --------------------------------------- | ------------------------------------------------------------------------------- |
  | Database (`portfolio.db` + `-wal/-shm`) | `~/Library/Application Support/com.bures.realestate-tracker/`                   |
  | Pre-migration and pre-restore backups   | `~/Library/Application Support/com.bures.realestate-tracker/backups/`           |
  | Window size/position                    | `~/Library/Application Support/com.bures.realestate-tracker/.window-state.json` |
  | Error log (rotating, 5 × 1 MB)          | `~/Library/Logs/com.bures.realestate-tracker/app.log`                           |

- **WAL mode.** Committed data can sit in `portfolio.db-wal` until a checkpoint, so copying
  `portfolio.db` alone while the app runs can miss recent changes. Export a backup, or quit
  the app first and copy all three files (see [Back up](#back-up)). Pre-migration copies are
  made with `VACUUM INTO` and are always consistent.
- **Private to your user, not encrypted.** The app folder and its `backups/` are `0700` and
  every file in them `0600`: the app sets these modes at every start and writes its backups
  `0600`. The log folder is `0700` and its files `0600` from each start; a log file rotated in
  mid-session is `0644` inside the `0700` folder until the next start. On the very first launch
  the folder and database are created with default permissions and made private at the next
  launch; `~/Library` is already private to your user, so this exposes nothing. The app does not
  encrypt the files; turn on FileVault to encrypt the disk.

To open the folder, in Finder choose **Go → Go to Folder…** (⇧⌘G) and paste the path.

Decisions: ADR 0080, ADR 0147.

## Back up

- **Export a backup.** Open **Settings → Backup & Restore → Export backup…**. The app saves one
  JSON file (`portfolio-backup-yyyy-mm-dd.json`) with all properties, mortgages, valuations,
  leases, holding costs, assumptions and scenarios.
- **How often.** After a session of edits, before a large change (an import, a restore,
  deleting a property) and **before installing a new version**.
- **Keep copies off the Mac.** Save a copy to an external disk or other storage you control.
  The file holds your full financial records, so treat it like a bank statement.
- **Time Machine works too.** It also copies the app folder. Do not copy `portfolio.db` by hand
  while the app is running: recent changes can still sit in `portfolio.db-wal`. Quit the app
  first and copy all three files.

## Update the app

1. **Export a backup** (above).
2. **Quit the app** with ⌘Q. Closing the window (⌘W) only hides it.
3. **Replace the app.** Download the new `.dmg` from
   [Releases](https://github.com/vlastimilbures/real-estate-tracker/releases), open it and
   drag the app to Applications, replacing the old one. Your data is not in the app, so it
   stays.
4. **Open it.** If macOS blocks the new copy, allow it as on the first install (see
   [Install](../README.md#install)).
5. If the new version changes how data is stored, it first writes a verified copy of the old
   database to `backups/pre-migration-v<old>-to-v<new>-<date>.sqlite`, then upgrades.

**Which databases upgrade.** A database last opened with version 1.4.0 or later (database
version 8 or later) upgrades as described above. An older one is not upgraded:
the app stops with "This database was last opened with a version older than 1.4.0. Open it
once with version 1.5.0, then update." and writes nothing to it. Install 1.5.0, open the
database once (it upgrades it), quit, then install the current version. A JSON backup from
any version restores in any later version (next section), unless it holds data that version
refuses: since 1.6.0, for example, two loans on one property starting within a month of each
other, or a development-loan tranche in a loan's last two payments. Restore then
refuses the file and the current data stays.

Decisions: ADR 0226, ADR 0230.

## Restore a backup

- **What it does.** **Settings → Backup & Restore → Choose backup file…** reads a JSON backup
  and **replaces all current data** with it. Backups from older versions are upgraded as they
  are restored. Restore accepts only the app's JSON backups. Every record is checked first,
  scenarios included; a file with a record the app cannot use is refused and lists it, and
  nothing changes. A value outside the ranges the forms accept (for example a 60-year
  fixation from an older version, or a size with two or more decimals) is not refused: the
  confirm step lists it and the button reads **Restore anyway**. After the restore, the Data check lists
  it so you can fix it: on the Dashboard for the active properties it shows, on Property
  detail for that property. An inactive property's values are listed once you reactivate
  it. Restored data is always treated as yours: after a restore the app shows no sample
  banner, even on a new Mac whose first launch filled in the sample.
- **A scenario the app cannot read.** The app does not start with one: it stops on the
  startup screen like any unreadable record (see [If an upgrade fails](#if-an-upgrade-fails)),
  so a backup exported in Settings never contains one, and a backup that does is refused.
  The exception is the safety copy that **Restore a backup…** on the startup screen saves
  first: it holds the unreadable record, so it cannot be restored.
- **Safety copy first.** Before it changes anything, the app saves your current data as
  `backups/portfolio-before-restore-<date>.json`. If that copy cannot be saved, the restore
  does not start. If the restore itself fails, it is rolled back and your data is unchanged.
  If the restore went through but the data could not be read back, the app stops on the
  error screen with "Your last change was saved, but the data could not be read back.", names
  the safety copy and offers **Try again**, which only reads the data again.
- **Undo a restore.** Restore the safety copy (not possible for a restore started from the
  startup screen because of an unreadable record: that copy holds the record). Click **Choose backup file…**, press ⇧⌘G in the
  file picker, paste
  `~/Library/Application Support/com.bures.realestate-tracker/backups/`, and pick the
  `portfolio-before-restore-…` file with the right date. The time in its name is UTC.
- **Clear sample works the same way.** **Clear sample and start my own** first saves
  `backups/portfolio-before-clear-sample-<date>.json`; if that copy cannot be saved, nothing is
  deleted. If the data cannot be read back afterwards, the app stops on the same error screen
  and still names that copy. To undo it, restore that file as above. The restored sample shows as
  ordinary data, without the sample banner.

## Move to a new Mac

1. **On the old Mac, export a backup** (**Settings → Backup & Restore → Export backup…**) and
   copy the file to the new Mac.
2. **Install the app on the new Mac** (see [Install](../README.md#install), including the
   first-launch step).
3. **Open it.** The first launch fills in the fictional sample portfolio.
4. **Restore your backup.** **Settings → Backup & Restore → Choose backup file…**, pick the
   file and confirm with **Restore now**. Your data, assumptions and scenarios replace the
   sample, and the sample banner does not come back.

## If an upgrade fails

When the app cannot open or upgrade the database, it shows **Could not open the database**
with the reason and the steps that can help. Every case has **Show data folder**, which opens
the app folder in Finder with `portfolio.db` selected. **Try again** appears only where a
retry can succeed.

An upgrade runs one step per database version, and each step is saved on its own. Before the
first step, the app saves a pre-migration copy in `backups/`. So an upgrade that stops can
leave the database partly upgraded. The screen tells you which case you are in:

- **Nothing was changed**: "The database upgrade failed and was rolled back" or "…did not
  start because the safety backup could not be written". The previous version of the app
  still opens the database. Reinstall that version
  and report the problem (below). For the safety-backup message, free some disk space first,
  then click **Try again**.
- **Partly upgraded**: "The database upgrade failed at version N … the database is now at
  version M". The steps before version N were saved, so the previous app version no longer
  opens this database. The screen names the pre-migration copy (`pre-migration-…sqlite`). To
  go back to the previous app version, put that copy back (see
  [Put back a pre-migration copy](#put-back-a-pre-migration-copy)). Report the problem either
  way. A brand-new database has no copy, and none is needed: it held no data yet.
- **"This database was saved by a newer version of the app"**: open it with that newer
  version.
- **"This database was last opened with a version older than 1.4.0"**: nothing was changed.
  Open it once with version 1.5.0, then update (see
  [Which databases upgrade](#update-the-app)).
- **"The database file failed its integrity check"**: the database file is damaged. Restore your
  latest JSON backup (next section), or put back a pre-migration copy.
- **"A saved record contains a value the app cannot read"** or **"A saved scenario cannot
  be read"**: click **Restore a backup…** on the screen. It works like Restore in Settings: it
  first saves your current data as `backups/portfolio-before-restore-<date>.json`, then
  replaces it with the backup. The screen names that safety copy; click **Open the app** to
  continue. Without a backup, the record must be removed by hand or reported (below); your
  data on disk is not changed. When the record is `assumptions 1: row not found`, restore a
  backup made before the row went missing: the safety copy taken before that restore has no
  assumptions either, so it cannot itself be restored. A future change to how scenarios
  are stored ships with a database upgrade, so an older app version stops with "saved by a
  newer version" instead.

The details are in the app log: `~/Library/Logs/com.bures.realestate-tracker/app.log`.

Decisions: ADR 0231, ADR 0252.

## Restore a JSON backup when the app cannot start

Only an unreadable record, scenarios included, offers **Restore a backup…** on the startup
screen. For any other failure, start the app with an empty database, then restore in
Settings:

1. **Quit the app** (⌘Q).
2. Click **Show data folder** on the screen, or open
   `~/Library/Application Support/com.bures.realestate-tracker/` in Finder (⇧⌘G).
3. **Move aside, do not delete,** `portfolio.db`, `portfolio.db-wal` and `portfolio.db-shm`
   (some may not exist). Put them in a new folder outside the app folder, for example on the
   Desktop. Leave `backups/` where it is.
4. **Open the app.** It starts with a new database holding the sample portfolio.
5. Go to **Settings → Backup & Restore**, click **Choose backup file…** and restore your
   latest JSON backup.
6. Check your properties. Delete the moved-aside files only once you are sure you do not
   need them.

## Put back a pre-migration copy

A pre-migration copy (`backups/pre-migration-…sqlite`) is a full database file from just before
an upgrade. The app's Restore cannot read it; put it back by hand. Use it when the database
is damaged and you have no newer JSON backup, or to return to the previous app version after
an upgrade. Anything you changed after that upgrade is lost.

1. **Quit the app** (⌘Q). It must not be running.
2. Open `~/Library/Application Support/com.bures.realestate-tracker/` in Finder (⇧⌘G).
3. **Move aside, do not delete,** the current `portfolio.db`, `portfolio.db-wal` and
   `portfolio.db-shm` (some may not exist). Put them in a new folder outside the app folder,
   for example on the Desktop.
4. **Copy** (do not move) the `pre-migration-…sqlite` file you want from `backups/` into the
   app folder and rename the copy to `portfolio.db`.
5. **Open the app** that matches the copy. The previous version opens it as it was. A newer
   version upgrades it again, writing a new pre-migration copy first.
6. Check your properties, then export a fresh JSON backup. Delete the moved-aside files only
   once you are sure you do not need them.

## Reporting a problem

Use the
[bug report form](https://github.com/vlastimilbures/real-estate-tracker/issues/new?template=bug_report.yml).
**Do not attach your database, backups or bank statements.** Describe the inputs, or reproduce
the problem with the sample portfolio. If you include lines from `app.log`, remove anything
personal first.
