/**
 * Recertification Pre-Flight Cleaner: checks whether certification campaign data is fit to launch.
 * Pure functions, no I/O, so the same code runs in the browser and in Vitest.
 */
import { readField, type ColumnMapping } from '../shell/columns';
import { toCsv } from '../shell/csvParser';
import { isInactive, normaliseKey } from '../shell/status';
import type { Severity } from '../shell/severity';
import { readinessBand, readinessScore, type ReadinessBand } from './score';

export interface CheckInfo {
  id: string;
  label: string;
  severity: Severity;
  owner: string;
  fix: string;
}

export const PREFLIGHT_CHECKS: CheckInfo[] = [
  {
    id: 'RCP-01',
    label: 'Review item with no manager or reviewer',
    severity: 'High',
    owner: 'IAM team with HR',
    fix: 'Assign the correct manager or a named reviewer before launch, or route the item to the campaign owner.',
  },
  {
    id: 'RCP-02',
    label: 'Manager or reviewer inactive, terminated or not in the identity list',
    severity: 'High',
    owner: 'IAM team with HR',
    fix: 'Reassign the item to the current manager or a delegate, and refresh the reviewer data.',
  },
  {
    id: 'RCP-03',
    label: 'Uncorrelated or orphan account (no linked identity)',
    severity: 'High',
    owner: 'Application owner',
    fix: 'Correlate the account to its identity, assign an owner to certify it, or disable it if it is no longer needed.',
  },
  {
    id: 'RCP-04',
    label: 'Duplicate review item: same identity, account, application and entitlement',
    severity: 'Low',
    owner: 'IAM team',
    fix: 'Remove the duplicate from the campaign data so the reviewer sees the item once.',
  },
  {
    id: 'RCP-05',
    label: 'Service, shared or admin account inside a user certification',
    severity: 'Medium',
    owner: 'Application owner',
    fix: 'Move the account to a separate service or privileged account review with a named owner.',
  },
  {
    id: 'RCP-06',
    label: 'Identity terminated in HR or inactive, but still holding entitlements',
    severity: 'Critical',
    owner: 'IAM team with HR',
    fix: 'Remove the access through the leaver process before launch, and check why it was not removed earlier.',
  },
  {
    id: 'RCP-07',
    label: 'Reviewer overloaded: more items than a set limit (default 150)',
    severity: 'Low',
    owner: 'Campaign owner',
    fix: 'Split the review across delegates or sub-certifications so each reviewer can decide carefully.',
  },
];

const CHECK_BY_ID = new Map(PREFLIGHT_CHECKS.map((c) => [c.id, c]));
export const DEFAULT_OVERLOAD_THRESHOLD = 150;

export interface PreflightInputs {
  cert: { rows: Record<string, string>[]; headers: string[]; mapping: ColumnMapping };
  identity?: { rows: Record<string, string>[]; mapping: ColumnMapping } | null;
  hr?: { rows: Record<string, string>[]; mapping: ColumnMapping } | null;
  overloadThreshold?: number;
  /** Reference date for HR end dates, ISO yyyy-mm-dd. Defaults to today. */
  asOf?: string;
}

export interface Defect {
  id: string;
  ruleId: string;
  check: string;
  severity: Severity;
  rowNumber: number | null;
  identityName: string;
  accountName: string;
  application: string;
  entitlement: string;
  reviewer: string;
  detail: string;
  owner: string;
  fix: string;
  /** Index of the certification row this defect belongs to, or null for reviewer-level defects. */
  rowIndex: number | null;
}

export interface ReviewerLoad {
  reviewer: string;
  displayName: string;
  items: number;
  overloaded: boolean;
}

export interface CleanedRow {
  values: Record<string, string>;
  flag: string;
}

export interface PreflightResult {
  defects: Defect[];
  reviewers: ReviewerLoad[];
  cleaned: { headers: string[]; rows: CleanedRow[] };
  duplicatesRemoved: number;
  threshold: number;
  kpis: {
    reviewItems: number;
    cleanItems: number;
    flaggedItems: number;
    totalDefects: number;
    bySeverity: Record<Severity, number>;
    byRule: Record<string, number>;
    score: number;
    band: ReadinessBand;
  };
  notes: string[];
}

interface IdentityRecord {
  name: string;
  status: string;
  keys: string[];
}

function buildLookup(records: IdentityRecord[]): Map<string, IdentityRecord> {
  const map = new Map<string, IdentityRecord>();
  for (const r of records) {
    for (const k of r.keys) {
      if (k && !map.has(k)) map.set(k, r);
    }
  }
  return map;
}

const SERVICE_TYPES = /service|shared|admin|privileged|system|generic|bot|rpa/i;
const SERVICE_NAME = /^(svc|srv|sa|adm|admin|shared|sys)[._-]/i;

function parseDate(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

export function runPreflight(inputs: PreflightInputs): PreflightResult {
  const notes: string[] = [];
  const threshold =
    inputs.overloadThreshold && inputs.overloadThreshold > 0 ? Math.floor(inputs.overloadThreshold) : DEFAULT_OVERLOAD_THRESHOLD;
  const asOf = inputs.asOf ?? new Date().toISOString().slice(0, 10);
  const cm = inputs.cert.mapping;
  const rows = inputs.cert.rows;
  const get = (row: Record<string, string>, key: string) => readField(row, cm, key);

  // Identity list lookup (optional).
  const hasIdentityList = !!inputs.identity && inputs.identity.rows.length > 0;
  const identityRecords: IdentityRecord[] = hasIdentityList
    ? inputs.identity!.rows.map((r) => {
        const m = inputs.identity!.mapping;
        return {
          name: readField(r, m, 'IdentityName'),
          status: readField(r, m, 'Status'),
          keys: [readField(r, m, 'IdentityName'), readField(r, m, 'EmployeeId'), readField(r, m, 'Email')].map(normaliseKey),
        };
      })
    : [];
  const identityLookup = buildLookup(identityRecords);

  // HR snapshot lookup (optional).
  const hasHr = !!inputs.hr && inputs.hr.rows.length > 0;
  const hrRecords: IdentityRecord[] = hasHr
    ? inputs.hr!.rows.map((r) => {
        const m = inputs.hr!.mapping;
        const status = readField(r, m, 'Status');
        const end = parseDate(readField(r, m, 'EndDate'));
        const leftByDate = end !== null && end <= asOf;
        const left = isInactive(status) || leftByDate;
        const reason = isInactive(status)
          ? `status ${status}`
          : leftByDate
            ? `an end date of ${end}`
            : status;
        return {
          name: readField(r, m, 'IdentityName') || readField(r, m, 'EmployeeId'),
          status: left ? reason : status,
          keys: [readField(r, m, 'IdentityName'), readField(r, m, 'EmployeeId')].map(normaliseKey),
          left,
        } as IdentityRecord & { left: boolean };
      })
    : [];
  const hrLookup = buildLookup(hrRecords) as Map<string, IdentityRecord & { left: boolean }>;

  // Identities as they appear in the extract, used when no identity list is supplied.
  const extractIdentities = new Map<string, string>();
  for (const r of rows) {
    const n = normaliseKey(get(r, 'IdentityName'));
    if (n && !extractIdentities.has(n)) extractIdentities.set(n, get(r, 'IdentityStatus'));
  }

  const defects: Defect[] = [];
  const rowFlags: string[][] = rows.map(() => []);
  let counter = 0;
  const add = (
    ruleId: string,
    rowIndex: number | null,
    detail: string,
    extra: Partial<Pick<Defect, 'reviewer' | 'identityName' | 'accountName' | 'application' | 'entitlement'>> = {},
  ) => {
    const c = CHECK_BY_ID.get(ruleId)!;
    const row = rowIndex === null ? null : rows[rowIndex];
    counter++;
    defects.push({
      id: `D${String(counter).padStart(3, '0')}`,
      ruleId,
      check: c.label,
      severity: c.severity,
      rowNumber: rowIndex === null ? null : rowIndex + 2,
      identityName: extra.identityName ?? (row ? get(row, 'IdentityName') : ''),
      accountName: extra.accountName ?? (row ? get(row, 'AccountName') : ''),
      application: extra.application ?? (row ? get(row, 'Application') : ''),
      entitlement: extra.entitlement ?? (row ? get(row, 'Entitlement') : ''),
      reviewer: extra.reviewer ?? (row ? reviewerOf(row) : ''),
      detail,
      owner: c.owner,
      fix: c.fix,
      rowIndex,
    });
    if (rowIndex !== null && !rowFlags[rowIndex].includes(ruleId)) rowFlags[rowIndex].push(ruleId);
  };

  function reviewerOf(row: Record<string, string>): string {
    return get(row, 'ReviewerId') || get(row, 'ManagerId');
  }

  const isOrphan = (row: Record<string, string>) => {
    const corr = get(row, 'CorrelationStatus');
    if (/uncorrelated|orphan|not correlated|uncorrelated/i.test(corr)) return true;
    if (/^(false|no|0)$/i.test(corr.trim())) return true;
    return get(row, 'IdentityName') === '';
  };

  // Duplicates: RCP-04, later copies of the same identity, account, application and entitlement.
  const firstSeen = new Map<string, number>();
  const duplicateRows = new Set<number>();
  rows.forEach((row, i) => {
    const key = ['IdentityName', 'AccountName', 'Application', 'Entitlement'].map((k) => normaliseKey(get(row, k))).join('|');
    if (firstSeen.has(key)) duplicateRows.add(i);
    else firstSeen.set(key, i);
  });

  // Terminated or inactive identities still holding entitlements: RCP-06, one defect per identity.
  const terminated = new Map<string, { rowsIdx: number[]; reasons: string[]; name: string }>();

  rows.forEach((row, i) => {
    const reviewer = reviewerOf(row);
    const orphan = isOrphan(row);

    if (duplicateRows.has(i)) {
      const key = ['IdentityName', 'AccountName', 'Application', 'Entitlement'].map((k) => normaliseKey(get(row, k))).join('|');
      add('RCP-04', i, `Duplicate of the item on row ${(firstSeen.get(key) ?? 0) + 2} of the certification extract.`);
    }

    if (reviewer === '') {
      add('RCP-01', i, 'No manager or reviewer is set, so nobody is assigned to decide this item.');
    } else {
      const key = normaliseKey(reviewer);
      let problem = '';
      if (hasIdentityList) {
        const rec = identityLookup.get(key);
        if (!rec) problem = `Reviewer ${reviewer} is not in the identity list`;
        else if (isInactive(rec.status)) problem = `Reviewer ${rec.name || reviewer} is ${rec.status.toLowerCase()} in the identity list`;
      } else if (extractIdentities.has(key) && isInactive(extractIdentities.get(key))) {
        problem = `Reviewer ${reviewer} is ${(extractIdentities.get(key) ?? '').toLowerCase()} in the certification extract`;
      }
      if (!problem && hasHr) {
        const hr = hrLookup.get(key);
        if (hr && hr.left) problem = `Reviewer ${hr.name || reviewer} has ${hr.status} in the HR snapshot`;
      }
      if (problem) add('RCP-02', i, `${problem}, so the item cannot be certified by them.`, { reviewer });
    }

    if (orphan) {
      const corr = get(row, 'CorrelationStatus');
      add(
        'RCP-03',
        i,
        `Account ${get(row, 'AccountName')} is not linked to an identity${corr ? ` (correlation status: ${corr})` : ''}.`,
      );
    }

    const type = get(row, 'AccountType');
    const acct = get(row, 'AccountName');
    if ((type && SERVICE_TYPES.test(type)) || (!type && SERVICE_NAME.test(acct))) {
      add('RCP-05', i, `Account ${acct} is ${/^[aeiou]/i.test(type || 'service') ? 'an' : 'a'} ${(type || 'service').toLowerCase()} account included in a user certification.`);
    }

    if (!orphan) {
      const idName = get(row, 'IdentityName');
      const idKey = normaliseKey(idName);
      const reasons: string[] = [];
      if (isInactive(get(row, 'IdentityStatus'))) reasons.push(`identity status is ${get(row, 'IdentityStatus')} in the extract`);
      const hr = hasHr ? hrLookup.get(idKey) ?? hrLookup.get(normaliseKey(acct)) : undefined;
      if (hr && hr.left) reasons.push(`HR shows ${hr.status}`);
      const idr = hasIdentityList ? identityLookup.get(idKey) : undefined;
      if (idr && isInactive(idr.status) && !isInactive(get(row, 'IdentityStatus'))) {
        reasons.push(`identity list status is ${idr.status}`);
      }
      if (reasons.length > 0 && get(row, 'Entitlement') !== '') {
        if (!terminated.has(idKey)) terminated.set(idKey, { rowsIdx: [], reasons, name: idName });
        terminated.get(idKey)!.rowsIdx.push(i);
      }
    }
  });

  for (const t of terminated.values()) {
    const ents = t.rowsIdx.map((i) => `${get(rows[i], 'Application')}: ${get(rows[i], 'Entitlement')}`);
    const first = t.rowsIdx[0];
    add(
      'RCP-06',
      first,
      `${t.name} is a leaver or inactive (${t.reasons.join('; ')}) but still holds ${ents.length} ${ents.length === 1 ? 'entitlement' : 'entitlements'}: ${ents.join('; ')}.`,
    );
    for (const i of t.rowsIdx) if (!rowFlags[i].includes('RCP-06')) rowFlags[i].push('RCP-06');
  }

  // Reviewer workload: RCP-07.
  const loads = new Map<string, number>();
  for (const row of rows) {
    const reviewer = reviewerOf(row);
    if (!reviewer) continue;
    loads.set(reviewer, (loads.get(reviewer) ?? 0) + 1);
  }
  const displayFor = (reviewer: string) => {
    const rec = hasIdentityList ? identityLookup.get(normaliseKey(reviewer)) : undefined;
    return rec?.name && rec.name !== reviewer ? `${rec.name} (${reviewer})` : reviewer;
  };
  const reviewers: ReviewerLoad[] = [...loads.entries()]
    .map(([reviewer, items]) => ({ reviewer, displayName: displayFor(reviewer), items, overloaded: items > threshold }))
    .sort((a, b) => b.items - a.items || a.reviewer.localeCompare(b.reviewer));
  for (const r of reviewers) {
    if (!r.overloaded) continue;
    add('RCP-07', null, `Reviewer ${r.displayName} has ${r.items} items, above the limit of ${threshold}.`, {
      reviewer: r.reviewer,
      identityName: '',
      accountName: '',
      application: '',
      entitlement: '',
    });
  }

  defects.sort(
    (a, b) => a.ruleId.localeCompare(b.ruleId) || (a.rowNumber ?? 0) - (b.rowNumber ?? 0) || a.reviewer.localeCompare(b.reviewer),
  );
  defects.forEach((d, i) => {
    d.id = `D${String(i + 1).padStart(3, '0')}`;
  });

  // Cleaned extract: duplicates removed, every other row kept and flagged.
  const headers = [...inputs.cert.headers.filter((h) => h !== 'PreflightFlag'), 'PreflightFlag'];
  const cleanedRows: CleanedRow[] = [];
  rows.forEach((row, i) => {
    if (duplicateRows.has(i)) return;
    const flags = [...rowFlags[i]].sort();
    cleanedRows.push({ values: row, flag: flags.length ? flags.join('; ') : 'OK' });
  });

  const bySeverity: Record<Severity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const byRule: Record<string, number> = {};
  for (const c of PREFLIGHT_CHECKS) byRule[c.id] = 0;
  for (const d of defects) {
    bySeverity[d.severity]++;
    byRule[d.ruleId] = (byRule[d.ruleId] ?? 0) + 1;
  }
  const flaggedItems = cleanedRows.filter((r) => r.flag !== 'OK').length;
  const score = readinessScore(bySeverity);

  if (!hasIdentityList) notes.push('No identity list was supplied, so reviewer status was checked against the certification extract only.');
  if (!hasHr) notes.push('No HR snapshot was supplied, so leavers were detected from identity status only.');

  return {
    defects,
    reviewers,
    cleaned: { headers, rows: cleanedRows },
    duplicatesRemoved: duplicateRows.size,
    threshold,
    kpis: {
      reviewItems: rows.length,
      cleanItems: cleanedRows.length - flaggedItems,
      flaggedItems,
      totalDefects: defects.length,
      bySeverity,
      byRule,
      score,
      band: readinessBand(score),
    },
    notes,
  };
}

export function cleanedExtractCsv(result: PreflightResult): string {
  return toCsv(
    result.cleaned.headers,
    result.cleaned.rows.map((r) => ({ ...r.values, PreflightFlag: r.flag })),
  );
}
