import { useMemo, useState } from 'react';
import { AppShell } from './shell/AppShell';
import { ColumnMapper } from './shell/ColumnMapper';
import { DemoButton } from './shell/DemoButton';
import { Dropzone } from './shell/Dropzone';
import { ExportBar } from './shell/ExportBar';
import { FindingsTable, type FindingRow } from './shell/FindingsTable';
import { KpiCards, type Kpi } from './shell/KpiCards';
import { useFileSlot, type FileSlot } from './shell/useFileSlot';
import type { ColumnDef } from './shell/columns';
import { CERT_COLUMNS, HR_COLUMNS, IDENTITY_COLUMNS } from './data/columns';
import { DEMO_FILES, DEMO_LABEL } from './data/demo';
import { defectsCsv, preflightSummary } from './rules/exports';
import { DEFAULT_OVERLOAD_THRESHOLD, PREFLIGHT_CHECKS, cleanedExtractCsv, runPreflight } from './rules/preflight';

const TOOL_NAME = 'Recertification Pre-Flight Cleaner';

interface SlotViewProps {
  title: string;
  description: string;
  required: boolean;
  slot: FileSlot;
  columns: ColumnDef[];
}

function SlotView({ title, description, required, slot, columns }: SlotViewProps) {
  return (
    <div className="stack">
      <Dropzone
        title={title}
        description={description}
        required={required}
        fileName={slot.fileName}
        rowCount={slot.parsed ? slot.parsed.rows.length : null}
        error={slot.error}
        onFile={(f) => void slot.loadFile(f)}
        onClear={slot.clear}
      />
      {slot.parsed ? (
        <ColumnMapper
          slotTitle={title}
          headers={slot.parsed.headers}
          columns={columns}
          mapping={slot.mapping}
          onChange={slot.setMapping}
        />
      ) : null}
    </div>
  );
}

export function App() {
  const cert = useFileSlot(CERT_COLUMNS);
  const identity = useFileSlot(IDENTITY_COLUMNS);
  const hr = useFileSlot(HR_COLUMNS);
  const [ran, setRan] = useState(false);
  const [thresholdText, setThresholdText] = useState(String(DEFAULT_OVERLOAD_THRESHOLD));

  const threshold = (() => {
    const n = Number.parseInt(thresholdText, 10);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_OVERLOAD_THRESHOLD;
  })();

  const loadDemo = () => {
    cert.loadText(DEMO_FILES.cert.fileName, DEMO_FILES.cert.text, true);
    identity.loadText(DEMO_FILES.identity.fileName, DEMO_FILES.identity.text, true);
    hr.loadText(DEMO_FILES.hr.fileName, DEMO_FILES.hr.text, true);
    setThresholdText(String(DEFAULT_OVERLOAD_THRESHOLD));
    setRan(true);
  };

  const reset = () => {
    cert.clear();
    identity.clear();
    hr.clear();
    setThresholdText(String(DEFAULT_OVERLOAD_THRESHOLD));
    setRan(false);
  };

  const identityUsable = !!identity.parsed && identity.ready;
  const hrUsable = !!hr.parsed && hr.ready;
  const canRun = cert.ready && (!identity.parsed || identity.ready) && (!hr.parsed || hr.ready);
  const demoLoaded = cert.isDemo;

  const result = useMemo(() => {
    if (!ran || !canRun || !cert.parsed) return null;
    return runPreflight({
      cert: { rows: cert.parsed.rows, headers: cert.parsed.headers, mapping: cert.mapping },
      identity: identityUsable && identity.parsed ? { rows: identity.parsed.rows, mapping: identity.mapping } : null,
      hr: hrUsable && hr.parsed ? { rows: hr.parsed.rows, mapping: hr.mapping } : null,
      overloadThreshold: threshold,
    });
  }, [ran, canRun, cert.parsed, cert.mapping, identity.parsed, identity.mapping, hr.parsed, hr.mapping, identityUsable, hrUsable, threshold]);

  const datasetLabel = demoLoaded ? DEMO_LABEL : 'Uploaded certification data (processed locally)';
  const summaryOptions = {
    datasetLabel,
    sources: {
      cert: cert.fileName ?? '',
      identity: identityUsable ? identity.fileName : null,
      hr: hrUsable ? hr.fileName : null,
    },
  };

  const kpis: Kpi[] = result
    ? [
        {
          label: 'Readiness score',
          value: `${result.kpis.score} / 100`,
          hint: result.kpis.band,
          tone: result.kpis.band === 'Ready' ? 'ok' : result.kpis.band === 'Review first' ? 'warn' : 'danger',
        },
        { label: 'Review items', value: result.kpis.reviewItems, tone: 'info' },
        ...PREFLIGHT_CHECKS.map<Kpi>((c) => ({
          label: `${c.id} ${c.label.split(':')[0].split(' (')[0]}`,
          value: result.kpis.byRule[c.id] ?? 0,
          tone: c.severity === 'Critical' ? 'danger' : c.severity === 'High' ? 'warn' : c.severity === 'Medium' ? 'medium' : 'info',
          hint: c.severity,
        })),
      ]
    : [];

  const findingRows: FindingRow[] = result
    ? result.defects.map((d) => ({
        id: d.id,
        ruleId: d.ruleId,
        severity: d.severity,
        cells: {
          row: d.rowNumber === null ? '' : String(d.rowNumber),
          identityName: d.identityName,
          accountName: d.accountName,
          application: d.application,
          reviewer: d.reviewer,
          detail: d.detail,
          owner: d.owner,
          fix: d.fix,
        },
      }))
    : [];

  const warnings = [cert.parsed, identity.parsed, hr.parsed].flatMap((p) => p?.warnings ?? []);
  const anyFile = !!(cert.fileName || identity.fileName || hr.fileName);

  return (
    <AppShell toolName={TOOL_NAME}>
      <div className="tool-intro">
        <p className="kicker">IAM demo tool</p>
        <h1>{TOOL_NAME}</h1>
        <p className="lead">
          Check a certification extract before a campaign launches, so reviewers only see items they can actually decide.
          It finds missing or inactive reviewers, orphan accounts, duplicates, service accounts in a user review, leavers who
          still hold access, and overloaded reviewers. A practical demo of certification campaign preparation. Your files are
          read in this browser tab only.
        </p>
        <div className="button-row">
          <DemoButton onLoad={loadDemo} loaded={demoLoaded} />
          <button type="button" className="btn btn-danger" onClick={reset} disabled={!anyFile}>
            Clear all
          </button>
        </div>
      </div>

      <section className="section" aria-labelledby="inputs-heading">
        <h2 id="inputs-heading">1. Add your campaign data</h2>
        <p className="muted">
          Load the certification extract. The manager or identity list and HR snapshot are optional but make the leaver and
          reviewer checks stronger. Or try the fictional Taff Valley Services demo data above.
        </p>
        <div className="slot-grid">
          <SlotView title="Certification extract" description="Review items for the campaign." required slot={cert} columns={CERT_COLUMNS} />
          <SlotView title="Manager or identity list" description="Identities and their status, used to check reviewers." required={false} slot={identity} columns={IDENTITY_COLUMNS} />
          <SlotView title="HR snapshot" description="Employment status and end dates." required={false} slot={hr} columns={HR_COLUMNS} />
        </div>
        <div className="field" style={{ maxWidth: 320, marginTop: 20 }}>
          <label className="field-label" htmlFor="threshold">
            Reviewer overload limit (items)
          </label>
          <input
            id="threshold"
            type="number"
            min={1}
            step={1}
            value={thresholdText}
            onChange={(e) => setThresholdText(e.target.value)}
          />
        </div>
        {warnings.length > 0 ? (
          <div className="notice notice-warn" role="status" style={{ marginTop: 16 }}>
            {warnings.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
        ) : null}
        <div className="button-row" style={{ marginTop: 20 }}>
          <button type="button" className="btn btn-primary" disabled={!canRun} onClick={() => setRan(true)}>
            Run pre-flight check
          </button>
          {!canRun ? <span className="muted">Load the certification extract and map all required columns to continue.</span> : null}
        </div>
      </section>

      {result ? (
        <>
          <section className="section" aria-labelledby="summary-heading">
            <h2 id="summary-heading">2. Readiness</h2>
            <p className="muted">
              {datasetLabel}. Readiness band: <strong>{result.kpis.band}</strong>.{' '}
              {result.duplicatesRemoved} duplicate {result.duplicatesRemoved === 1 ? 'row' : 'rows'} removed from the cleaned
              extract, {result.kpis.flaggedItems} items flagged.
            </p>
            <KpiCards items={kpis} />
            <p className="muted" style={{ marginTop: 12, fontSize: 14 }}>
              The score starts at 100 and subtracts 5 per Critical, 3 per High, 1 per Medium and 0.25 per Low finding, floored
              at 0. Bands: 90 to 100 Ready, 70 to 89 Review first, under 70 Not ready. The bands are a planning aid, not a
              standard.
            </p>
            {result.notes.length > 0 ? (
              <div className="notice notice-info">
                {result.notes.map((n) => (
                  <div key={n}>{n}</div>
                ))}
              </div>
            ) : null}
          </section>

          <section className="section" aria-labelledby="reviewers-heading">
            <h2 id="reviewers-heading">3. Items per reviewer</h2>
            <p className="muted">Overload limit: {result.threshold} items.</p>
            <div className="table-wrap" role="region" aria-label="Items per reviewer" tabIndex={0}>
              <table className="data-table">
                <caption className="visually-hidden">Items per reviewer</caption>
                <thead>
                  <tr>
                    <th scope="col">Reviewer</th>
                    <th scope="col" className="num">Items</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.reviewers.map((r) => (
                    <tr key={r.reviewer}>
                      <td>{r.displayName}</td>
                      <td className="num">{r.items}</td>
                      <td>
                        <span className={`chip ${r.overloaded ? 'chip-warn' : 'chip-ok'}`}>
                          {r.overloaded ? 'Overloaded' : 'Within limit'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="section" aria-labelledby="findings-heading">
            <h2 id="findings-heading">4. Defects</h2>
            <FindingsTable
              rows={findingRows}
              caption="Pre-flight defects"
              rules={PREFLIGHT_CHECKS.map((c) => ({ id: c.id, label: c.label }))}
              columns={[
                { key: 'row', label: 'Row' },
                { key: 'identityName', label: 'Identity' },
                { key: 'accountName', label: 'Account' },
                { key: 'application', label: 'Application' },
                { key: 'reviewer', label: 'Reviewer' },
                { key: 'detail', label: 'Detail' },
                { key: 'owner', label: 'Owner to fix' },
                { key: 'fix', label: 'Suggested fix' },
              ]}
            />
          </section>

          <section className="section" aria-labelledby="export-heading">
            <h2 id="export-heading">5. Export</h2>
            <p className="muted">
              The cleaned extract keeps every non-duplicate row and marks defects in a PreflightFlag column. Nothing is
              silently deleted. Downloads are built in memory in your browser.
            </p>
            <ExportBar
              items={[
                { filename: 'preflight-defects.csv', label: 'Download defects CSV', kind: 'csv', build: () => defectsCsv(result) },
                {
                  filename: 'certification-extract-cleaned.csv',
                  label: 'Download cleaned extract CSV',
                  kind: 'csv',
                  build: () => cleanedExtractCsv(result),
                },
                { filename: 'preflight-summary.md', label: 'Download pre-flight summary', kind: 'markdown', build: () => preflightSummary(result, summaryOptions) },
              ]}
              copyMarkdown={() => preflightSummary(result, summaryOptions)}
            />
          </section>
        </>
      ) : null}

      <section className="section" aria-labelledby="rules-heading">
        <h2 id="rules-heading">Checks</h2>
        <div className="table-wrap" role="region" aria-label="Pre-flight checks" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Check</th>
                <th scope="col">Description</th>
                <th scope="col">Severity</th>
              </tr>
            </thead>
            <tbody>
              {PREFLIGHT_CHECKS.map((c) => (
                <tr key={c.id}>
                  <td className="mono">{c.id}</td>
                  <td>{c.label}</td>
                  <td>{c.severity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
