# Recertification pre-flight summary

Dataset: Taff Valley Services quarterly manager certification (fictional)

## Sources

- Certification extract: certification-extract.csv
- Manager or identity list: identity-list.csv
- HR snapshot: hr-snapshot.csv
- Reviewer overload limit: 150 items

## Readiness

Readiness score: **45.75 / 100 (Not ready)**

The score starts at 100 and subtracts 5 per Critical, 3 per High, 1 per Medium and 0.25 per Low finding, floored at 0. Bands: 90 to 100 Ready, 70 to 89 Review first, under 70 Not ready. The bands are a planning aid, not a standard.

| Measure | Value |
|---|---|
| Review items in extract | 296 |
| Duplicate rows removed from cleaned extract | 8 |
| Items flagged in cleaned extract | 22 |
| Items with no defect | 266 |
| Total defects | 27 |
| Critical | 2 |
| High | 13 |
| Medium | 3 |
| Low | 9 |

## Defects by check

| Check | Description | Severity | Defects |
|---|---|---|---|
| RCP-01 | Review item with no manager or reviewer | High | 6 |
| RCP-02 | Manager or reviewer inactive, terminated or not in the identity list | High | 3 |
| RCP-03 | Uncorrelated or orphan account (no linked identity) | High | 4 |
| RCP-04 | Duplicate review item: same identity, account, application and entitlement | Low | 8 |
| RCP-05 | Service, shared or admin account inside a user certification | Medium | 3 |
| RCP-06 | Identity terminated in HR or inactive, but still holding entitlements | Critical | 2 |
| RCP-07 | Reviewer overloaded: more items than a set limit (default 150) | Low | 1 |

## Launch checklist for the campaign owner

- [ ] RCP-01 Review item with no manager or reviewer: 6 to fix. Assign the correct manager or a named reviewer before launch, or route the item to the campaign owner.
- [ ] RCP-02 Manager or reviewer inactive, terminated or not in the identity list: 3 to fix. Reassign the item to the current manager or a delegate, and refresh the reviewer data.
- [ ] RCP-03 Uncorrelated or orphan account (no linked identity): 4 to fix. Correlate the account to its identity, assign an owner to certify it, or disable it if it is no longer needed.
- [ ] RCP-04 Duplicate review item: same identity, account, application and entitlement: 8 to fix. Remove the duplicate from the campaign data so the reviewer sees the item once.
- [ ] RCP-05 Service, shared or admin account inside a user certification: 3 to fix. Move the account to a separate service or privileged account review with a named owner.
- [ ] RCP-06 Identity terminated in HR or inactive, but still holding entitlements: 2 to fix. Remove the access through the leaver process before launch, and check why it was not removed earlier.
- [ ] RCP-07 Reviewer overloaded: more items than a set limit (default 150): 1 to fix. Split the review across delegates or sub-certifications so each reviewer can decide carefully.
- [ ] Re-run the pre-flight check after fixes and confirm the readiness band before launch.
- [ ] Campaign owner sign-off: name ____________________ date ____________

## Items per reviewer

| Reviewer | Items | Overloaded |
|---|---|---|
| Carys Vaughan (TVM01) | 161 | Yes |
| Rhys Llewellyn (TVM02) | 33 | No |
| Ffion Meredith (TVM03) | 32 | No |
| Owain Bowen (TVM04) | 31 | No |
| Seren Parry (TVM05) | 30 | No |
| Gethin Griffiths (TVM06) | 2 | No |
| Elin Edwards (TVM07) | 1 | No |

## Defects

| ID | Check | Severity | Row | Identity | Account | Detail | Owner to fix |
|---|---|---|---|---|---|---|---|
| D001 | RCP-01 | High | 172 | Elin Davies | elin.davies | No manager or reviewer is set, so nobody is assigned to decide this item. | IAM team with HR |
| D002 | RCP-01 | High | 189 | Bethan Meredith | bethan.meredith | No manager or reviewer is set, so nobody is assigned to decide this item. | IAM team with HR |
| D003 | RCP-01 | High | 206 | Steffan Havard | steffan.havard | No manager or reviewer is set, so nobody is assigned to decide this item. | IAM team with HR |
| D004 | RCP-01 | High | 223 | Ieuan Davies | ieuan.davies | No manager or reviewer is set, so nobody is assigned to decide this item. | IAM team with HR |
| D005 | RCP-01 | High | 240 | Llinos Llewellyn | llinos.llewellyn | No manager or reviewer is set, so nobody is assigned to decide this item. | IAM team with HR |
| D006 | RCP-01 | High | 257 | Efa Hopkins | efa.hopkins | No manager or reviewer is set, so nobody is assigned to decide this item. | IAM team with HR |
| D007 | RCP-02 | High | 167 | Gethin Phillips | gethin.phillips | Reviewer Gethin Griffiths is inactive in the identity list, so the item cannot be certified by them. | IAM team with HR |
| D008 | RCP-02 | High | 204 | Rhian James | rhian.james | Reviewer Gethin Griffiths is inactive in the identity list, so the item cannot be certified by them. | IAM team with HR |
| D009 | RCP-02 | High | 241 | Llinos Llewellyn | llinos.llewellyn | Reviewer Elin Edwards is terminated in the identity list, so the item cannot be certified by them. | IAM team with HR |
| D010 | RCP-03 | High | 182 | Unknown (orphan.acct1) | orphan.acct1 | Account orphan.acct1 is not linked to an identity (correlation status: Uncorrelated). | Application owner |
| D011 | RCP-03 | High | 205 | Unknown (orphan.acct2) | orphan.acct2 | Account orphan.acct2 is not linked to an identity (correlation status: Uncorrelated). | Application owner |
| D012 | RCP-03 | High | 228 | Unknown (orphan.acct3) | orphan.acct3 | Account orphan.acct3 is not linked to an identity (correlation status: Uncorrelated). | Application owner |
| D013 | RCP-03 | High | 251 |  | legacy.user4 | Account legacy.user4 is not linked to an identity (correlation status: Orphan). | Application owner |
| D014 | RCP-04 | Low | 290 | Angharad Vaughan | angharad.vaughan | Duplicate of the item on row 202 of the certification extract. | IAM team |
| D015 | RCP-04 | Low | 291 | Aled Watkins | aled.watkins | Duplicate of the item on row 213 of the certification extract. | IAM team |
| D016 | RCP-04 | Low | 292 | Catrin Bevan | catrin.bevan | Duplicate of the item on row 224 of the certification extract. | IAM team |
| D017 | RCP-04 | Low | 293 | Emrys Evans | emrys.evans | Duplicate of the item on row 235 of the certification extract. | IAM team |
| D018 | RCP-04 | Low | 294 | Anwen Pritchard | anwen.pritchard | Duplicate of the item on row 246 of the certification extract. | IAM team |
| D019 | RCP-04 | Low | 295 | Osian Parry | osian.parry | Duplicate of the item on row 268 of the certification extract. | IAM team |
| D020 | RCP-04 | Low | 296 | Gwen Bowen | gwen.bowen | Duplicate of the item on row 279 of the certification extract. | IAM team |
| D021 | RCP-04 | Low | 297 | Carys Morgan | carys.morgan | Duplicate of the item on row 2 of the certification extract. | IAM team |
| D022 | RCP-05 | Medium | 192 | Service account svc.treasury.batch | svc.treasury.batch | Account svc.treasury.batch is a service account included in a user certification. | Application owner |
| D023 | RCP-05 | Medium | 221 | Shared account shared.payroll.inbox | shared.payroll.inbox | Account shared.payroll.inbox is a shared account included in a user certification. | Application owner |
| D024 | RCP-05 | Medium | 250 | Admin account adm.ledger.support | adm.ledger.support | Account adm.ledger.support is an admin account included in a user certification. | Application owner |
| D025 | RCP-06 | Critical | 122 | Ifan Prosser | ifan.prosser | Ifan Prosser is a leaver or inactive (HR shows status Leaver) but still holds 3 entitlements: Taff Valley HR Portal: Manager Self-Service; Taff Valley Finance Ledger: Period Close; Taff Valley Treasury: Viewer. | IAM team with HR |
| D026 | RCP-06 | Critical | 215 | Cerys Griffiths | cerys.griffiths | Cerys Griffiths is a leaver or inactive (identity status is Inactive in the extract; HR shows status Leaver) but still holds 3 entitlements: Taff Valley Finance Ledger: Period Close; Taff Valley Treasury: Viewer; Taff Valley HR Portal: Manager Self-Service. | IAM team with HR |
| D027 | RCP-07 | Low |  |  |  | Reviewer Carys Vaughan (TVM01) has 161 items, above the limit of 150. | Campaign owner |

---

Generated locally by the Recertification Pre-Flight Cleaner demo. All processing happens in the browser and nothing is uploaded.
