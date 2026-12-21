import certification_extractCsv from '../data/certification-extract.csv?raw';
import identity_listCsv from '../data/identity-list.csv?raw';
import hr_snapshotCsv from '../data/hr-snapshot.csv?raw';
import { describe, expect, it } from 'vitest';
import { autoMapColumns } from '../shell/columns';
import { parseCsv } from '../shell/csvParser';
import { CERT_COLUMNS, HR_COLUMNS, IDENTITY_COLUMNS } from '../data/columns';
import { defectsCsv, preflightSummary } from './exports';
import { cleanedExtractCsv, runPreflight, type PreflightInputs } from './preflight';
import { readinessBand, readinessScore } from './score';

const DATA: Record<string, string> = {
  'certification-extract.csv': certification_extractCsv,
  'identity-list.csv': identity_listCsv,
  'hr-snapshot.csv': hr_snapshotCsv,
};
const read = (name: string) => DATA[name];
const ASOF = '2026-12-21';

function demoInputs(opts: { identity?: boolean; hr?: boolean; threshold?: number } = {}): PreflightInputs {
  const c = parseCsv(read('certification-extract.csv'));
  const i = parseCsv(read('identity-list.csv'));
  const h = parseCsv(read('hr-snapshot.csv'));
  return {
    cert: { rows: c.rows, headers: c.headers, mapping: autoMapColumns(c.headers, CERT_COLUMNS) },
    identity: opts.identity === false ? null : { rows: i.rows, mapping: autoMapColumns(i.headers, IDENTITY_COLUMNS) },
    hr: opts.hr === false ? null : { rows: h.rows, mapping: autoMapColumns(h.headers, HR_COLUMNS) },
    overloadThreshold: opts.threshold,
    asOf: ASOF,
  };
}

const count = (r: ReturnType<typeof runPreflight>, id: string) => r.defects.filter((d) => d.ruleId === id).length;

describe('Recertification pre-flight demo data (Taff Valley Services quarterly certification)', () => {
  const result = runPreflight(demoInputs());

  it('loads about 300 review items', () => {
    expect(result.kpis.reviewItems).toBe(296);
  });

  it('RCP-01 finds 6 items with no manager or reviewer', () => {
    expect(count(result, 'RCP-01')).toBe(6);
    expect(result.defects.find((d) => d.ruleId === 'RCP-01')?.severity).toBe('High');
  });

  it('RCP-02 finds 3 items with an inactive or terminated manager', () => {
    expect(count(result, 'RCP-02')).toBe(3);
  });

  it('RCP-03 finds 4 uncorrelated or orphan accounts', () => {
    expect(count(result, 'RCP-03')).toBe(4);
  });

  it('RCP-04 finds 8 duplicate review items', () => {
    expect(count(result, 'RCP-04')).toBe(8);
    expect(result.duplicatesRemoved).toBe(8);
  });

  it('RCP-05 finds 3 service, shared or admin accounts', () => {
    expect(count(result, 'RCP-05')).toBe(3);
    expect(result.defects.find((d) => d.ruleId === 'RCP-05')?.severity).toBe('Medium');
  });

  it('RCP-06 finds 2 terminated identities still holding entitlements', () => {
    const f = result.defects.filter((d) => d.ruleId === 'RCP-06');
    expect(f).toHaveLength(2);
    expect(f.every((d) => d.severity === 'Critical')).toBe(true);
  });

  it('RCP-07 finds 1 reviewer above the default limit of 150', () => {
    expect(result.threshold).toBe(150);
    expect(count(result, 'RCP-07')).toBe(1);
    const top = result.reviewers[0];
    expect(top.displayName).toBe('Carys Vaughan (TVM01)');
    expect(top.items).toBe(161);
    expect(top.overloaded).toBe(true);
  });

  it('totals 27 defects and a readiness score of 45.75 (Not ready)', () => {
    expect(result.kpis.byRule).toEqual({
      'RCP-01': 6,
      'RCP-02': 3,
      'RCP-03': 4,
      'RCP-04': 8,
      'RCP-05': 3,
      'RCP-06': 2,
      'RCP-07': 1,
    });
    expect(result.kpis.totalDefects).toBe(27);
    expect(result.kpis.bySeverity).toEqual({ Critical: 2, High: 13, Medium: 3, Low: 9 });
    expect(result.kpis.score).toBe(45.75);
    expect(result.kpis.band).toBe('Not ready');
  });

  it('respects a custom overload limit', () => {
    expect(count(runPreflight(demoInputs({ threshold: 200 })), 'RCP-07')).toBe(0);
    expect(count(runPreflight(demoInputs({ threshold: 30 })), 'RCP-07')).toBe(4);
  });

  it('cleaned extract removes duplicates, keeps every other row and flags defects', () => {
    expect(result.cleaned.rows).toHaveLength(296 - 8);
    expect(result.cleaned.headers.at(-1)).toBe('PreflightFlag');
    const csv = cleanedExtractCsv(result);
    expect(csv.split('\r\n')[0].endsWith(',PreflightFlag')).toBe(true);
    expect(result.cleaned.rows.some((r) => r.flag === 'OK')).toBe(true);
    expect(result.cleaned.rows.some((r) => r.flag.includes('RCP-06'))).toBe(true);
    expect(result.kpis.flaggedItems).toBe(22);
  });

  it('builds the defects CSV and pre-flight summary', () => {
    const csv = defectsCsv(result);
    expect(csv.split('\r\n')[0]).toContain('OwnerToFix,SuggestedFix');
    expect(csv.trim().split('\r\n')).toHaveLength(28);
    const md = preflightSummary(result, {
      datasetLabel: 'Taff Valley Services quarterly manager certification (fictional)',
      sources: { cert: 'certification-extract.csv', identity: 'identity-list.csv', hr: 'hr-snapshot.csv' },
    });
    expect(md).toContain('45.75 / 100 (Not ready)');
    expect(md).toContain('## Launch checklist for the campaign owner');
    expect(md).toContain('## Items per reviewer');
  });

  it('still finds every planted defect type without the optional files, except HR-only leavers', () => {
    const r = runPreflight(demoInputs({ identity: false, hr: false }));
    expect(count(r, 'RCP-01')).toBe(6);
    expect(count(r, 'RCP-03')).toBe(4);
    expect(count(r, 'RCP-04')).toBe(8);
    expect(count(r, 'RCP-05')).toBe(3);
    expect(count(r, 'RCP-06')).toBe(1);
    expect(r.notes.length).toBe(2);
  });
});

describe('Readiness score', () => {
  it('weights severities and floors at 0', () => {
    expect(readinessScore({ Critical: 0, High: 0, Medium: 0, Low: 0 })).toBe(100);
    expect(readinessScore({ Critical: 1, High: 1, Medium: 1, Low: 1 })).toBe(90.75);
    expect(readinessScore({ Critical: 30, High: 0, Medium: 0, Low: 0 })).toBe(0);
  });

  it('uses the planning bands', () => {
    expect(readinessBand(90)).toBe('Ready');
    expect(readinessBand(89.75)).toBe('Review first');
    expect(readinessBand(70)).toBe('Review first');
    expect(readinessBand(69.75)).toBe('Not ready');
  });
});

describe('Pre-flight edge cases', () => {
  const cert = (rows: Record<string, string>[]) => ({
    rows,
    headers: Object.keys(rows[0]),
    mapping: autoMapColumns(Object.keys(rows[0]), CERT_COLUMNS),
  });
  const base = {
    IdentityName: 'Test Person',
    AccountName: 'test.person',
    Application: 'App',
    Entitlement: 'Viewer',
    IdentityStatus: 'Active',
    ManagerId: 'Manager One',
    ReviewerId: '',
  };

  it('RCP-02 flags a reviewer who is not in the identity list', () => {
    const list = [{ IdentityName: 'Someone Else', Status: 'Active' }];
    const r = runPreflight({
      cert: cert([base]),
      identity: { rows: list, mapping: autoMapColumns(['IdentityName', 'Status'], IDENTITY_COLUMNS) },
      asOf: ASOF,
    });
    expect(count(r, 'RCP-02')).toBe(1);
    expect(r.defects[0].detail).toContain('not in the identity list');
  });

  it('RCP-05 detects service accounts by name when AccountType is missing', () => {
    const r = runPreflight({ cert: cert([{ ...base, AccountName: 'svc.batch' }]), asOf: ASOF });
    expect(count(r, 'RCP-05')).toBe(1);
  });

  it('RCP-06 treats a past HR end date as a leaver, using dd/mm/yyyy dates', () => {
    const hr = [{ IdentityName: 'Test Person', Status: 'Active', EndDate: '30/11/2026' }];
    const r = runPreflight({
      cert: cert([base]),
      hr: { rows: hr, mapping: autoMapColumns(Object.keys(hr[0]), HR_COLUMNS) },
      asOf: ASOF,
    });
    expect(count(r, 'RCP-06')).toBe(1);
  });
});
