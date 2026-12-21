// Generates the synthetic Taff Valley Services quarterly manager certification demo CSVs.
// Deterministic: running it again produces identical files. All data is fictional.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const FIRST = ['Carys','Rhys','Ffion','Owain','Seren','Gethin','Elin','Iwan','Nia','Dylan','Megan','Tomos','Bethan','Huw','Lowri','Gareth','Angharad','Rhian','Steffan','Eleri','Aled','Cerys','Sioned','Ieuan','Catrin','Geraint','Mared','Emrys','Heledd','Llinos','Dewi','Anwen','Macsen','Tegwen','Bryn','Efa','Cai','Nerys','Osian','Mari','Ifan','Lowri','Gwen','Morgan','Alun','Eiry','Hywel','Mali','Trystan','Enfys'];
const LAST = ['Morgan','Evans','Price','Davies','Rees','Lewis','Hughes','Thomas','Jones','Williams','Bevan','Prosser','Watkins','Howells','Vaughan','Llewellyn','Meredith','Bowen','Parry','Griffiths','Edwards','James','Powell','Lloyd','Owen','Jenkins','Phillips','Hopkins','Havard','Pritchard'];

const q = (v) => {
  const s = String(v ?? '');
  return /[",;\n\r]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (headers, rows, { bom = false, delim = ',' } = {}) =>
  (bom ? '\uFEFF' : '') + [headers.join(delim), ...rows.map((r) => headers.map((h) => q(r[h])).join(delim))].join('\r\n') + '\r\n';

// Managers (reviewers). M6 is inactive, M7 has left.
const managers = [
  { id: 'TVM01', name: 'Carys Vaughan', status: 'Active', dept: 'Finance' },
  { id: 'TVM02', name: 'Rhys Llewellyn', status: 'Active', dept: 'Operations' },
  { id: 'TVM03', name: 'Ffion Meredith', status: 'Active', dept: 'Customer Services' },
  { id: 'TVM04', name: 'Owain Bowen', status: 'Active', dept: 'Payroll' },
  { id: 'TVM05', name: 'Seren Parry', status: 'Active', dept: 'IT' },
  { id: 'TVM06', name: 'Gethin Griffiths', status: 'Inactive', dept: 'Finance' },
  { id: 'TVM07', name: 'Elin Edwards', status: 'Terminated', dept: 'Operations' },
];
const reviewerFor = (i) => (i < 160 ? 'TVM01' : ['TVM02', 'TVM03', 'TVM04', 'TVM05'][i % 4]);

// 96 identities, 3 entitlements each = 288 base items.
const identities = [];
const used = new Set(managers.map((m) => m.name));
let k = 0;
while (identities.length < 96) {
  const f = FIRST[k % FIRST.length];
  const l = LAST[(k * 7 + Math.floor(k / LAST.length)) % LAST.length];
  const name = `${f} ${l}`;
  k++;
  if (used.has(name)) continue;
  used.add(name);
  const n = identities.length + 1;
  identities.push({ id: `TVS${String(n).padStart(4, '0')}`, name, account: `${f}.${l}`.toLowerCase(), email: `${f}.${l}@taffvalley.example`.toLowerCase() });
}

const APPS = [
  ['Taff Valley Treasury', ['Viewer', 'Preparer', 'Approver']],
  ['Taff Valley HR Portal', ['Employee Self-Service', 'Manager Self-Service', 'HR Reports']],
  ['Taff Valley Finance Ledger', ['Read Only', 'Journal Entry', 'Period Close']],
];

const items = [];
identities.forEach((idn, idx) => {
  for (let e = 0; e < 3; e++) {
    const i = items.length;
    const [app, ents] = APPS[(idx + e) % APPS.length];
    const reviewer = reviewerFor(i);
    items.push({
      IdentityName: idn.name,
      AccountName: idn.account,
      Application: app,
      Entitlement: ents[(idx + e) % 3],
      IdentityStatus: 'Active',
      ManagerId: reviewer,
      ReviewerId: reviewer,
      AccountType: 'User',
      LastLogin: `2026-${String(((i * 5) % 11) + 1).padStart(2, '0')}-${String(((i * 7) % 27) + 1).padStart(2, '0')}`,
      CorrelationStatus: 'Correlated',
      _idn: idn,
    });
  }
});

// Helper: pick base item indexes that belong to a reviewer other than M1, spread out, avoiding clashes.
const chosen = new Set();
const pick = (count, start, step, predicate = () => true) => {
  const out = [];
  let i = start;
  while (out.length < count) {
    if (!chosen.has(i) && predicate(items[i])) {
      chosen.add(i);
      out.push(i);
    }
    i = (i + step) % items.length;
  }
  return out;
};

// RCP-01: 6 items with no manager or reviewer.
for (const i of pick(6, 170, 17)) {
  items[i].ManagerId = '';
  items[i].ReviewerId = '';
}
// RCP-02: 3 items whose manager is inactive or terminated.
const inactive = pick(3, 165, 37);
inactive.forEach((i, j) => {
  const m = j === 2 ? 'TVM07' : 'TVM06';
  items[i].ManagerId = m;
  items[i].ReviewerId = m;
});
// RCP-03: 4 uncorrelated or orphan accounts.
const orph = pick(4, 180, 23);
orph.forEach((i, j) => {
  items[i].AccountName = j === 3 ? `legacy.user${j + 1}` : `orphan.acct${j + 1}`;
  items[i].IdentityName = j === 3 ? '' : `Unknown (${items[i].AccountName})`;
  items[i].CorrelationStatus = j === 3 ? 'Orphan' : 'Uncorrelated';
  items[i]._orphan = true;
});
// RCP-05: 3 service, shared or admin accounts inside the user certification.
const svc = pick(3, 190, 29);
const svcDefs = [
  ['svc.treasury.batch', 'Service', 'Taff Valley Treasury', 'Batch Runner'],
  ['shared.payroll.inbox', 'Shared', 'Taff Valley HR Portal', 'Payroll Inbox Access'],
  ['adm.ledger.support', 'Admin', 'Taff Valley Finance Ledger', 'System Administrator'],
];
svc.forEach((i, j) => {
  const [acct, type, app, ent] = svcDefs[j];
  items[i].AccountName = acct;
  items[i].AccountType = type;
  items[i].Application = app;
  items[i].Entitlement = ent;
  items[i].IdentityName = `${type} account ${acct}`;
  items[i]._svc = true;
});

// RCP-06: 2 identities terminated in HR (one also inactive in the extract), 2 items each, with valid reviewers.
const termIds = [identities[40], identities[71]];
for (const t of termIds) {
  const rows = items.filter((r) => r._idn === t);
  rows.forEach((r, j) => {
    r.IdentityStatus = t === termIds[1] ? 'Inactive' : 'Active';
    void j;
  });
}

// RCP-04: 8 duplicate items, copied from clean rows.
const dupSources = pick(8, 200, 11, (r) => r.ManagerId !== '' && r.ManagerId !== 'TVM06' && r.ManagerId !== 'TVM07');
const dups = dupSources.map((i) => ({ ...items[i] }));
const all = [...items, ...dups];

const CERT_HEADERS = ['IdentityName', 'AccountName', 'Application', 'Entitlement', 'IdentityStatus', 'ManagerId', 'ReviewerId', 'AccountType', 'LastLogin', 'CorrelationStatus'];

const identityList = [
  ...managers.map((m) => ({ IdentityName: m.name, Status: m.status, ManagerId: '', Email: `${m.name.toLowerCase().replace(' ', '.')}@taffvalley.example`, EmployeeId: m.id })),
  ...identities.map((idn) => ({ IdentityName: idn.name, Status: idn === termIds[1] ? 'Inactive' : 'Active', ManagerId: '', Email: idn.email, EmployeeId: idn.id })),
];

const hr = [
  ...managers.map((m) => ({ EmployeeId: m.id, IdentityName: m.name, Status: m.status === 'Terminated' ? 'Leaver' : m.status, EndDate: m.status === 'Terminated' ? '2026-09-30' : '', Department: m.dept, ManagerId: '' })),
  ...identities.map((idn, idx) => ({
    EmployeeId: idn.id,
    IdentityName: idn.name,
    Status: termIds.includes(idn) ? 'Leaver' : 'Active',
    EndDate: idn === termIds[0] ? '2026-10-16' : idn === termIds[1] ? '2026-11-06' : '',
    Department: ['Finance', 'Operations', 'Customer Services', 'Payroll', 'IT'][idx % 5],
    ManagerId: '',
  })),
];

const outputs = {
  'certification-extract.csv': csv(CERT_HEADERS, all, { bom: true }),
  'identity-list.csv': csv(['IdentityName', 'Status', 'ManagerId', 'Email', 'EmployeeId'], identityList),
  'hr-snapshot.csv': csv(['EmployeeId', 'IdentityName', 'Status', 'EndDate', 'Department', 'ManagerId'], hr, { delim: ';' }),
};

for (const dir of ['samples/input', 'src/data']) {
  mkdirSync(join(root, dir), { recursive: true });
  for (const [name, content] of Object.entries(outputs)) writeFileSync(join(root, dir, name), content);
}
const perReviewer = {};
for (const r of all) perReviewer[r.ReviewerId || '(none)'] = (perReviewer[r.ReviewerId || '(none)'] ?? 0) + 1;
console.log('items', all.length, 'per reviewer', perReviewer);
