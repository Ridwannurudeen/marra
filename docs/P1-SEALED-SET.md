# P1 sealed English and French evaluation set

Sealed at 2026-11-28T11:37:38Z, before any P1 lift code. The pre-lift code is tagged `p1-prelift-37c16c5`. The frozen 121-case P1 line, its labels and scorer are unchanged; its 25 November result (English 74.88%, French 81.55%, FAIL) stands and the 121 cases are now a development set.

The sealed set was produced in three isolated steps without opening the 121 cases, their receipts or any failure analysis: the first produced the label guide from the extraction schema, prompt text and frozen scorer rules only; the second authored 65 new fictional alerts from the guide only (English 44: debit 18, credit 14, failed 4, reversal 4, one-time code 4; French 21: debit 7, credit 6, failed 3, reversal 3, one-time code 2; 9 English and 5 French formats); the third labelled the unlabelled texts blind from the guide only. The two label sets agreed on all 65 kinds and all 528 labelled fields (0 disagreements).

The files were held privately by the owner, outside the implementation work, until the single final scoring run. Development used only the 121-case set. The final sealed result is recorded in [P1-LIFT-REPORT.md](P1-LIFT-REPORT.md#device-results-at-96f7ef6-pixel-28-to-29-nov-2026).

SHA-256:

```
3bb121ed94fa1bbaab48113121ad786ceed69efe0ecd59a6aacee543bb6bc173 *LABEL-GUIDE.md
d979b6503a1096dcaf7aad64fda44fadc04ef2001e2aa18c106c77bc97627b88 *sealed-cases.json
2fbd6a410779f165e63f3702575c79007b7fb0be745fd7acd3a4a82012694022 *sealed-texts.json
e6152d5381c89946d43cbd72a5f65428a9b9eca6546d73b7a9f45589d05276de *audit-labels.json
acc3b64f2d8bc97bf1b3148a9baf55aba913825c5982f9657408b7e5eb448542 *build_sealed.py
```
