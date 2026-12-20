// Import page building blocks: the file types' panel, one row per type (choose / drop /
// template, row errors, ADR 0212) and the tables for parse errors and refused rows.
import { useState, useRef, useCallback, useEffect, useId } from "react";
import { Button } from "../components/Button";
import { Panel, TableWrap } from "../components/layout";
import { Badge } from "../components/status";
import { HelpText } from "../components/HelpText";
import { CSV_MAX_BYTES, type CsvImportProblem } from "../../state/csv";
import { logFailure } from "../../state/diagnostics";
import { saveFile } from "../../state/platform";
import { toSaveFailed } from "../../state/actionError";
import { commandFailureText } from "../model/commandErrorText";
import { useT } from "../hooks/useT";
import { Disclosure } from "../components/Disclosure";
import { RowAction, RowActions } from "../components/RowActions";
import { FileDown } from "lucide-react";
import type { CsvRowError, ImportItem } from "../../state/csv";
import {
  changeValues,
  fieldLabel,
  groupByFile,
  itemLabel,
  itemNotes,
} from "../model/importPreview";
import { csvErrorText, importProblemText } from "../model/importMessages";
import type { FileState } from "../model/importSession";
import "../styles/import.css";
import { cx } from "../../lib/cx";
import { isEscape } from "../hooks/useDismiss";
import { anyOpen } from "../layers";
import { EMPTY } from "../../lib/format";

function saveCsv(filename: string, content: string) {
  return saveFile({
    filename,
    data: content,
    mime: "text/csv",
    filter: { name: "CSV", extensions: ["csv"] },
  });
}

/** A file's errors; the region names its file type (ADR 0225 §1). */
function ErrorTable({
  title,
  errors,
}: {
  title: string;
  errors: CsvRowError[];
}) {
  const t = useT();
  return (
    <TableWrap
      label={t.importPage.errorsTableName(title, errors.length)}
      className="mt-s3"
    >
      <table className="data">
        <thead>
          <tr>
            <th>{t.importPage.colRow}</th>
            <th className="left">{t.importPage.colField}</th>
            <th className="left">{t.importPage.colError}</th>
          </tr>
        </thead>
        <tbody>
          {errors.map((e, i) => (
            <tr key={i}>
              <td>{e.row === 0 ? t.importPage.wholeFile : e.row}</td>
              <td className="left">
                {e.field ? <code>{e.field}</code> : EMPTY}
              </td>
              <td className="left tone-negative">{csvErrorText(t, e.error)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

/** Rows that refused an import, across files (nothing was written). */
export function RefusedTable({ problems }: { problems: CsvImportProblem[] }) {
  const t = useT();
  const p = t.importPage;
  return (
    <TableWrap label={p.importRefused} className="mt-s3">
      <p className="error-text">{p.importRefused}</p>
      <table className="data">
        <thead>
          <tr>
            <th className="left">{p.colFile}</th>
            <th>{p.colRow}</th>
            <th className="left">{p.colField}</th>
            <th className="left">{p.colError}</th>
          </tr>
        </thead>
        <tbody>
          {problems.map((e, i) => (
            <tr key={i}>
              <td className="left">
                <code>{e.file}.csv</code>
              </td>
              <td>{e.row}</td>
              <td className="left">
                {e.field ? <code>{e.field}</code> : EMPTY}
              </td>
              <td className="left cell-message tone-negative">
                {importProblemText(t, e.problem)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

/** One CSV file type on the Import page (ADR 0212): its name, file and parser hook. */
export interface ImportFileType {
  key: string;
  title: string;
  /** The expected file name, shown until a file is chosen; the template's name. */
  file: string;
  templateFn: () => string;
  fileState: FileState<unknown> | null;
  /** `bytes` is null for a file over the size limit, which is not read. */
  onFile: (name: string, bytes: Uint8Array | null) => void;
}

/** The file types as rows of one panel, each its own drop target (ADR 0212). */
export function ImportFilesPanel({ files }: { files: ImportFileType[] }) {
  const t = useT();
  return (
    <Panel
      title={t.importPage.filesTitle}
      help={<HelpText>{t.importPage.dropOnRow}</HelpText>}
    >
      {/* An explicit list role: WebKit drops it from a list without bullets. */}
      <ul className="import-rows" role="list">
        {files.map((f) => (
          <ImportFileRow key={f.key} type={f} />
        ))}
      </ul>
    </Panel>
  );
}

/** A file's status badge: rows ready, no data rows (ADR 0185 §5) or its errors. */
function FileBadge({ state }: { state: FileState<unknown> }) {
  const t = useT();
  if (state.result.errors.length > 0)
    return (
      <Badge band="bad">
        {t.importPage.errorsBadge(state.result.errors.length)}
      </Badge>
    );
  if (state.result.rows.length === 0)
    return <Badge band="neutral">{t.importPage.noDataRows}</Badge>;
  return (
    <Badge band="good">
      {t.importPage.rowsReady(state.result.rows.length)}
    </Badge>
  );
}

function ImportFileRow({ type }: { type: ImportFileType }) {
  const t = useT();
  const { title, file, templateFn, fileState, onFile } = type;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const depth = useRef(0);
  const [templateError, setTemplateError] = useState<string | null>(null);

  async function saveTemplate() {
    setTemplateError(null);
    try {
      await saveCsv(file, templateFn());
    } catch (e) {
      logFailure("TEMPLATE", e);
      setTemplateError(
        t.importPage.templateFailed(commandFailureText(t, toSaveFailed(e))),
      );
    }
  }

  const acceptFile = useCallback(
    async (f: File) => {
      // An oversize file is refused on its size, before it is read (ADR 0053).
      onFile(
        f.name,
        f.size > CSV_MAX_BYTES ? null : new Uint8Array(await f.arrayBuffer()),
      );
    },
    [onFile],
  );

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    await acceptFile(f);
    if (inputRef.current) inputRef.current.value = "";
  }

  // A file dropped here is this row's type, whatever its name (ADR 0212 §2).
  function handleDrop(e: React.DragEvent<HTMLLIElement>) {
    e.preventDefault();
    depth.current = 0;
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void acceptFile(f);
  }

  return (
    <li
      className={cx("import-row", dragOver && "drag-over")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      // Entering the row's own parts fires enter there before leave here: count them,
      // so moving across the row does not flicker (WebKit gives no relatedTarget).
      onDragEnter={() => {
        depth.current += 1;
        setDragOver(true);
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setDragOver(false);
      }}
      onDrop={handleDrop}
    >
      <span className="import-row-type">{title}</span>
      {/* The expected name until a file is chosen, then the chosen file's. */}
      <span className={cx("import-row-file", fileState && "num is-chosen")}>
        {fileState?.name ?? file}
      </span>
      <span className="import-row-actions">
        <Button
          aria-label={
            fileState
              ? t.importPage.reuploadFor(title, fileState.name)
              : t.importPage.chooseFileFor(title)
          }
          onClick={() => inputRef.current?.click()}
        >
          {fileState ? t.importPage.reuploadShort : t.importPage.chooseFile}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={handleFile}
        />
        <RowActions>
          <RowAction
            icon={FileDown}
            label={t.importPage.templateFor(title)}
            onClick={() => void saveTemplate()}
          />
        </RowActions>
      </span>
      <span className="import-row-status">
        {fileState && <FileBadge state={fileState} />}
      </span>
      {templateError && (
        <p className="error-text import-row-detail">{templateError}</p>
      )}
      {fileState && fileState.result.errors.length > 0 && (
        <div className="import-row-detail">
          <ErrorTable title={title} errors={fileState.result.errors} />
        </div>
      )}
    </li>
  );
}

type RecordName = (i: ImportItem) => React.ReactNode;

/** A file's added records, each with its notes (ADR 0160). */
function AddedRecords({
  items,
  name,
}: {
  items: readonly ImportItem[];
  name: RecordName;
}) {
  const t = useT();
  return (
    // Explicit list roles: WebKit drops them from a list without bullets.
    <ul className="import-records" role="list">
      {items.map((i) => {
        const notes = itemNotes(t, i);
        return (
          <li key={i.row}>
            {name(i)}
            {notes.length > 0 && (
              <ul className="changes" role="list">
                {notes.map((n, k) => (
                  // Two events on one date give the same text.
                  <li key={k}>{n}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One changed column: its form label, then the CSV key (ADR 0290 §1). */
function FieldName({ field }: { field: string }) {
  const t = useT();
  const label = fieldLabel(t, field);
  return label === field ? (
    <code>{field}</code>
  ) : (
    <>
      {label} <code className="import-key">{field}</code>
    </>
  );
}

/** A file's updated records, each as a Field / Current / New table named by the record
 *  (ADR 0290 §1). */
function UpdatedRecords({
  items,
  name,
}: {
  items: readonly ImportItem[];
  name: RecordName;
}) {
  const t = useT();
  const p = t.importPage;
  return (
    <div className="import-updates">
      {items.map((i) => (
        <table key={i.row} className="data import-changes">
          <caption>{name(i)}</caption>
          <thead>
            <tr>
              <th scope="col" className="left">
                {p.colField}
              </th>
              <th scope="col">{p.colCurrent}</th>
              <th scope="col">{p.colNew}</th>
            </tr>
          </thead>
          <tbody>
            {i.changes.map((c) => {
              const v = changeValues(t, c);
              return (
                <tr key={c.field}>
                  <th scope="row" className="left">
                    <FieldName field={c.field} />
                  </th>
                  <td>{v.before}</td>
                  <td>{v.after}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
    </div>
  );
}

/** What an import will do (preview) or did (report), per file (ADR 0096). In the report
 *  each record's name opens its property. */
export function ImportSummary({
  items,
  mode,
  onOpenProperty,
}: {
  items: ImportItem[];
  mode: "preview" | "report";
  onOpenProperty?: ((id: string) => void) | undefined;
}) {
  const t = useT();
  const p = t.importPage;
  const addLabel = mode === "preview" ? p.willAdd : p.added;
  const updateLabel = mode === "preview" ? p.willUpdate : p.updated;
  const addOpen = (g: { added: readonly ImportItem[] }) =>
    g.added.some((i) => itemNotes(t, i).length > 0);

  const name = (i: ImportItem) =>
    onOpenProperty ? (
      <button
        type="button"
        className="link-button"
        onClick={() => onOpenProperty(i.propertyId)}
      >
        {itemLabel(i)}
      </button>
    ) : (
      itemLabel(i)
    );

  return (
    <div className="import-summary">
      {groupByFile(t, items).map((g) => (
        <div key={g.file} className="import-summary-file">
          <strong>{g.title}</strong>
          <span className="counts">
            {[
              addLabel(g.added.length),
              updateLabel(g.updated.length),
              p.unchangedCount(g.unchanged),
            ].join(" · ")}
          </span>
          {g.added.length > 0 && (
            // Open when an add has notes to read, in the preview and the report (ADR
            // 0160); keyed by that default so a new preview's default applies (ADR 0203 §3).
            <Disclosure
              key={`add-${addOpen(g)}`}
              label={addLabel(g.added.length)}
              defaultOpen={addOpen(g)}
            >
              <AddedRecords items={g.added} name={name} />
            </Disclosure>
          )}
          {g.updated.length > 0 && (
            <Disclosure
              label={updateLabel(g.updated.length)}
              defaultOpen={mode === "preview"}
            >
              <UpdatedRecords items={g.updated} name={name} />
            </Disclosure>
          )}
        </div>
      ))}
    </div>
  );
}

/** The Import button's id: focus returns to it after an import (ADR 0248 §3). */
export const IMPORT_BUTTON = "import-run";

/** Import and its overwrite/replace confirm (ADR 0096, ADR 0160), one bar: while the
 *  confirm is open it replaces Import (ADR 0290 §3). `scope` is the number of records a
 *  valid plan writes, or null without one. */
export function ImportActions({
  scope,
  counts,
  importing,
  disabled,
  confirming,
  onRun,
  onCancel,
}: {
  scope: number | null;
  counts: { added: number; updated: number; replacing: number };
  importing: boolean;
  disabled: boolean;
  confirming: boolean;
  /** Start the import; `confirmed` once the overwrite confirm was answered. */
  onRun: (confirmed: boolean) => void;
  onCancel: () => void;
}) {
  const t = useT();
  // Cancel puts focus back on Import, which is on the page again (ADR 0143 §3).
  const cancelled = useRef(false);
  useEffect(() => {
    if (confirming || !cancelled.current) return;
    cancelled.current = false;
    document.getElementById(IMPORT_BUTTON)?.focus();
  }, [confirming]);
  if (confirming)
    return (
      <ImportConfirm
        counts={counts}
        importing={importing}
        onConfirm={() => onRun(true)}
        onCancel={() => {
          cancelled.current = true;
          onCancel();
        }}
      />
    );
  return (
    <div className="row row-s3">
      <Button
        id={IMPORT_BUTTON}
        variant="primary"
        disabled={disabled}
        onClick={() => onRun(false)}
      >
        {importing
          ? t.importPage.importing
          : scope !== null
            ? t.importPage.importScope(scope, counts.added, counts.updated)
            : t.importPage.importSelected}
      </Button>
    </div>
  );
}

/** The overwrite/replace confirm (ADR 0096, ADR 0160): its message, Cancel and one danger
 *  button that names both counts (ADR 0290 §3). Focus starts on Cancel, the safe choice,
 *  and the message describes both buttons (ADR 0143 §3). */
function ImportConfirm({
  counts,
  importing,
  onConfirm,
  onCancel,
}: {
  counts: { added: number; updated: number; replacing: number };
  importing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const p = t.importPage;
  const id = useId();
  const messages = [
    counts.updated > 0 && p.confirmOverwriteMsg(counts.updated),
    counts.replacing > 0 && p.confirmReplaceMsg(counts.replacing),
  ].filter((m) => m !== false);
  const describedBy = messages.map((_, k) => `${id}-${k}`).join(" ");
  const rowRef = useRef<HTMLDivElement>(null);
  // Cancel is the bar's first button.
  useEffect(() => rowRef.current?.querySelector("button")?.focus(), []);
  return (
    // Escape takes the Cancel path; not while the import runs, nor while a dialog owns
    // Escape (ADR 0173).
    <div
      className="confirm-row import-confirm"
      ref={rowRef}
      onKeyDown={(e) => {
        if (isEscape(e) && !importing && !anyOpen()) onCancel();
      }}
    >
      <div className="confirm-row-content">
        {messages.map((m, k) => (
          <span key={k} className="confirm-msg" id={`${id}-${k}`}>
            {m}
          </span>
        ))}
        {/* One group, so the two buttons wrap together. */}
        <span className="import-confirm-buttons">
          <Button
            variant="ghost"
            disabled={importing}
            aria-describedby={describedBy}
            onClick={onCancel}
          >
            {t.common.cancel}
          </Button>
          <Button
            variant="danger"
            className="filled"
            disabled={importing}
            aria-describedby={describedBy}
            onClick={onConfirm}
          >
            {counts.updated > 0
              ? p.confirmOverwrite(
                  counts.updated,
                  counts.added + counts.updated,
                )
              : p.confirmReplace}
          </Button>
        </span>
      </div>
    </div>
  );
}
