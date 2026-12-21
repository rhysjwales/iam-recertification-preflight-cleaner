/** CSV and Markdown export builders for the Recertification Pre-Flight Cleaner. */
import { toCsv } from '../shell/csvParser';
import { PREFLIGHT_CHECKS, type PreflightResult } from './preflight';

export const DEFECT_HEADERS = [
  'DefectId',
  'RuleId',
  'Check',
  'Severity',
  'ExtractRow',
  'IdentityName',
  'AccountName',
  'Application',
  'Entitlement',
  'Reviewer',
  'Detail',
  'OwnerToFix',
  'SuggestedFix',
];

export function defectsCsv(result: PreflightResult): string {
  return toCsv(
    DEFECT_HEADERS,
    result.defects.map((d) => [
      d.id,
      d.ruleId,
      d.check,
      d.severity,
      d.rowNumber ?? '',
      d.identityName,
      d.accountName,
      d.application,
      d.entitlement,
      d.reviewer,
      d.detail,
      d.owner,
      d.fix,
    ]),
  );
}

function mdCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export interface SummaryOptions {
  datasetLabel: string;
  sources: { cert: string; identity: string | null; hr: string | null };
}

export function preflightSummary(result: PreflightResult, opts: SummaryOptions): string {
  const k = result.kpis;
  const lines: string[] = [];
  lines.push('# Recertification pre-flight summary', '');
  lines.push(`Dataset: ${opts.datasetLabel}`, '');
  lines.push('## Sources', '');
  lines.push(`- Certification extract: ${opts.sources.cert}`);
  lines.push(`- Manager or identity list: ${opts.sources.identity ?? 'Not supplied'}`);
  lines.push(`- HR snapshot: ${opts.sources.hr ?? 'Not supplied'}`);
  lines.push(`- Reviewer overload limit: ${result.threshold} items`, '');
  lines.push('## Readiness', '');
  lines.push(`Readiness score: **${k.score} / 100 (${k.band})**`, '');
  lines.push(
    'The score starts at 100 and subtracts 5 per Critical, 3 per High, 1 per Medium and 0.25 per Low finding, floored at 0. Bands: 90 to 100 Ready, 70 to 89 Review first, under 70 Not ready. The bands are a planning aid, not a standard.',
    '',
  );
  lines.push('| Measure | Value |', '|---|---|');
  lines.push(`| Review items in extract | ${k.reviewItems} |`);
  lines.push(`| Duplicate rows removed from cleaned extract | ${result.duplicatesRemoved} |`);
  lines.push(`| Items flagged in cleaned extract | ${k.flaggedItems} |`);
  lines.push(`| Items with no defect | ${k.cleanItems} |`);
  lines.push(`| Total defects | ${k.totalDefects} |`);
  lines.push(`| Critical | ${k.bySeverity.Critical} |`);
  lines.push(`| High | ${k.bySeverity.High} |`);
  lines.push(`| Medium | ${k.bySeverity.Medium} |`);
  lines.push(`| Low | ${k.bySeverity.Low} |`, '');
  lines.push('## Defects by check', '');
  lines.push('| Check | Description | Severity | Defects |', '|---|---|---|---|');
  for (const c of PREFLIGHT_CHECKS) {
    lines.push(`| ${c.id} | ${mdCell(c.label)} | ${c.severity} | ${k.byRule[c.id] ?? 0} |`);
  }
  lines.push('');
  lines.push('## Launch checklist for the campaign owner', '');
  for (const c of PREFLIGHT_CHECKS) {
    const n = k.byRule[c.id] ?? 0;
    const box = n === 0 ? '[x]' : '[ ]';
    lines.push(`- ${box} ${c.id} ${c.label}: ${n === 0 ? 'none found' : `${n} to fix. ${c.fix}`}`);
  }
  lines.push(`- [ ] Re-run the pre-flight check after fixes and confirm the readiness band before launch.`);
  lines.push(`- [ ] Campaign owner sign-off: name ____________________ date ____________`, '');
  lines.push('## Items per reviewer', '');
  lines.push('| Reviewer | Items | Overloaded |', '|---|---|---|');
  for (const r of result.reviewers) {
    lines.push(`| ${mdCell(r.displayName)} | ${r.items} | ${r.overloaded ? 'Yes' : 'No'} |`);
  }
  lines.push('');
  lines.push('## Defects', '');
  if (result.defects.length === 0) {
    lines.push('No defects found.', '');
  } else {
    lines.push('| ID | Check | Severity | Row | Identity | Account | Detail | Owner to fix |', '|---|---|---|---|---|---|---|---|');
    for (const d of result.defects) {
      lines.push(
        `| ${d.id} | ${d.ruleId} | ${d.severity} | ${d.rowNumber ?? ''} | ${mdCell(d.identityName)} | ${mdCell(d.accountName)} | ${mdCell(d.detail)} | ${mdCell(d.owner)} |`,
      );
    }
    lines.push('');
  }
  if (result.notes.length) {
    lines.push('## Notes', '');
    for (const n of result.notes) lines.push(`- ${n}`);
    lines.push('');
  }
  lines.push('---', '');
  lines.push(
    'Generated locally by the Recertification Pre-Flight Cleaner demo. All processing happens in the browser and nothing is uploaded.',
    '',
  );
  return lines.join('\n');
}
