/**
 * Export och import av all data som en JSON-fil, plus automatiska
 * säkerhetskopior som tas före varje import.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { Dialog } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { exportAllAsJson, importExportFile } from '../db/repositories/data';
import { db } from '../db/db';
import { parseExportFile, summarizeExport, type ExportFile } from '../domain/exportFormat';
import { formatDate, formatTime, toIsoDate } from '../domain/format';
import { exportSetsCsv } from '../db/repositories/analysis';
import { canShareFiles, downloadTextFile, shareTextFile } from '../utils/saveFile';

type Pending = { file: ExportFile; source: string };

export function DataPage() {
  // Exporten förbereds i förväg: delningsmenyn på iPhone måste öppnas direkt
  // när knappen trycks, utan att vänta på databasen först.
  const json = useLiveQuery(exportAllAsJson);
  const csv = useLiveQuery(exportSetsCsv);
  const backups = useLiveQuery(() => db.backups.orderBy('createdAt').reverse().toArray());
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const shareable = canShareFiles();

  const summary = json ? summarizeExport((JSON.parse(json) as ExportFile).data) : null;

  const onExport = async (mode: 'share' | 'download') => {
    if (!json) return;
    setMessage(null);
    const filename = `powerlifting-logg-${toIsoDate(Date.now())}.json`;
    if (mode === 'download') {
      downloadTextFile(filename, json);
      return;
    }
    const result = await shareTextFile(filename, json);
    if (result === 'downloaded') setMessage('Filen laddades ned.');
  };

  /** CSV för Excel: BOM först så att å, ä och ö visas rätt. */
  const onExportCsv = async (mode: 'share' | 'download') => {
    if (!csv) return;
    setMessage(null);
    const filename = `powerlifting-logg-set-${toIsoDate(Date.now())}.csv`;
    const text = '\uFEFF' + csv;
    if (mode === 'download') {
      downloadTextFile(filename, text, 'text/csv');
      return;
    }
    const result = await shareTextFile(filename, text, 'text/csv');
    if (result === 'downloaded') setMessage('Filen laddades ned.');
  };

  const onFileChosen = async (file: File | undefined) => {
    setErrors([]);
    setMessage(null);
    setPending(null);
    if (!file) return;
    const result = parseExportFile(await file.text());
    if (result.ok) setPending({ file: result.file, source: file.name });
    else setErrors(result.errors);
    if (fileInput.current) fileInput.current.value = '';
  };

  const onConfirmImport = async () => {
    if (!pending) return;
    setConfirming(false);
    try {
      await importExportFile(pending.file, `Före import av ${pending.source}`);
      setPending(null);
      setMessage('Importen är klar. Din tidigare data finns sparad som säkerhetskopia nedan.');
    } catch (e) {
      setErrors([`Importen misslyckades, ingenting ändrades. (${e instanceof Error ? e.message : String(e)})`]);
    }
  };

  const restoreBackup = (backupJson: string, createdAt: number) => {
    const result = parseExportFile(backupJson);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setPending({ file: result.file, source: `säkerhetskopian från ${formatDate(createdAt)} ${formatTime(createdAt)}` });
    setConfirming(true);
  };

  const pendingSummary = pending ? summarizeExport(pending.file.data) : null;

  return (
    <>
      <PageHeader title="Export och import" backTo="/mer" backLabel="Mer" />
      <div className="stack">
        {message && <div className="success-box">{message}</div>}
        {errors.length > 0 && (
          <div className="error-box">
            Filen kunde inte importeras:
            <ul>
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="section-title">Exportera</div>
        <div className="card stack">
          <p style={{ margin: 0 }}>
            Sparar <strong>all</strong> data som en JSON-fil. Filen fungerar på alla enheter – exportera från iPhone och
            importera på Android eller tvärtom.
          </p>
          {summary && (
            <p className="muted small" style={{ margin: 0 }}>
              {summary.workouts} pass · {summary.sets} set · {summary.exercises} övningar · {summary.programs} program
            </p>
          )}
          {shareable && (
            <button type="button" className="btn primary block" disabled={!json} onClick={() => void onExport('share')}>
              Dela / spara i Filer
            </button>
          )}
          <button
            type="button"
            className={`btn block ${shareable ? '' : 'primary'}`}
            disabled={!json}
            onClick={() => void onExport('download')}
          >
            Ladda ned fil
          </button>
        </div>

        <div className="section-title">Exportera set som CSV</div>
        <div className="card stack">
          <p style={{ margin: 0 }}>
            Alla set som en tabell för Excel eller Google Kalkylark: datum, övning, vikt, reps, RPE/RIR, e1RM och plan.
            CSV-filen kan <strong>inte</strong> importeras tillbaka – använd JSON-exporten som säkerhetskopia.
          </p>
          {shareable && (
            <button type="button" className="btn block" disabled={!csv} onClick={() => void onExportCsv('share')}>
              Dela CSV
            </button>
          )}
          <button type="button" className="btn block" disabled={!csv} onClick={() => void onExportCsv('download')}>
            Ladda ned CSV
          </button>
        </div>

        <div className="section-title">Importera</div>
        <div className="card stack">
          <p style={{ margin: 0 }}>
            Ersätter <strong>all</strong> data i appen med innehållet i en exportfil. Filen kontrolleras först, och en
            säkerhetskopia av nuvarande data sparas automatiskt.
          </p>
          <input
            ref={fileInput}
            type="file"
            hidden
            onChange={(e) => void onFileChosen(e.target.files?.[0])}
          />
          <button type="button" className="btn block" onClick={() => fileInput.current?.click()}>
            Välj fil…
          </button>
          {pending && pendingSummary && !confirming && (
            <div className="card accent stack">
              <div>
                <strong>{pending.source}</strong>
                <div className="muted small">Exporterad {formatDate(Date.parse(pending.file.exportedAt))}</div>
              </div>
              <div className="small">
                {pendingSummary.workouts} pass · {pendingSummary.sets} set · {pendingSummary.exercises} övningar ·{' '}
                {pendingSummary.programs} program
              </div>
              <button type="button" className="btn primary block" onClick={() => setConfirming(true)}>
                Ersätt all data med filen
              </button>
              <button type="button" className="btn ghost block" onClick={() => setPending(null)}>
                Avbryt
              </button>
            </div>
          )}
        </div>

        <div className="section-title">Automatiska säkerhetskopior</div>
        <div className="list">
          {backups && backups.length === 0 && (
            <div className="empty small">Inga än. En säkerhetskopia sparas automatiskt före varje import.</div>
          )}
          {backups?.map((b) => (
            <div key={b.id} className="list-item" style={{ cursor: 'default' }}>
              <div className="list-item-main">
                <span className="list-item-title">
                  {formatDate(b.createdAt)} {formatTime(b.createdAt)}
                </span>
                <span className="list-item-sub">{b.reason}</span>
              </div>
              <span className="spacer" />
              <button
                type="button"
                className="btn small"
                onClick={() => downloadTextFile(`powerlifting-logg-backup-${toIsoDate(b.createdAt)}.json`, b.json)}
              >
                Spara
              </button>
              <button type="button" className="btn small" onClick={() => restoreBackup(b.json, b.createdAt)}>
                Återställ
              </button>
            </div>
          ))}
        </div>
      </div>

      <Dialog
        open={confirming && pending !== null}
        title="Ersätta all data?"
        message={
          pending
            ? `All nuvarande data ersätts med innehållet i ${pending.source}. En säkerhetskopia av nuvarande data sparas först.`
            : undefined
        }
        actions={[{ label: 'Ersätt all data', variant: 'danger', onClick: () => void onConfirmImport() }]}
        onClose={() => {
          setConfirming(false);
          setPending(null);
        }}
      />
    </>
  );
}
