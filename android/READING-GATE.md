# Reading gate

## Current status, 29 Nov 2026

The release gate passed on clean source `96f7ef6`: 130/130 readings and 20/20 entropy probes were validated `ON_DEVICE`, with one distinct output at temperature 0 and ten at temperature 1. The run was 00:52:20 to 00:56:17 UTC; receipt SHA-256 `B18A95ABE662E9D3EC356710EF4073124FDB46EFC46F6CCD6E0B468327F89D6B`. Two BUSY probe attempts were retried under the policy below; readings had no retry. This receipt seeded the model manifest on the development and judged projects. The receipt is held privately by the owner; its APK binding comes from the run record, not a hash field in the receipt.

Run 5 on 28 Nov had already passed 130/130 readings and 20/20 probes, with one BUSY probe retry: receipt SHA-256 `DB20ECF53DD9386E883D64C226F55529EBC676D7CCF9C7B4BA6447F4A0D145A1`. That APK came from a dirty tree, so it demonstrates the retry policy but is not the release receipt. See the [README reading record](../README.md#reading-gate-on-the-pixel-passed-29-nov-2026) for the complete build and fixture bindings.

New readings use code-decided fee treatment. With a fee slot, debit, credit and reversal use `unknown`; every other admissible case uses `none`. The model chooses the kind from the typing-only allowed set. A singleton set is attributed to code, although its fresh on-device call and validation still run.

`validateReading` retains the server's existing `additional` and `included` formats for stored readings. New composition rejects those decisions. An `unknown` reading has no published `fee-charged` step: the server forbids that combination. The local reader discloses that a fee was charged and whether it was added or included is not confirmed. Unknown fee treatment disables balance arithmetic.

## Preserved device evidence

The original receipts are held privately by the owner and remain unchanged. The summaries below contain aggregates, receipt hashes and the observed decision only. Before run 5 on 28 Nov, no run had completed the full gate or its entropy probes.

### Run 1

`reading-gate-run1.json`, SHA-256:

`ABE0C40C69D504F05F97E454E80BBF2F58192A4143694F9A4A349C3E23EBB95A`

The receipt planned 80 reading calls and 20 probes. Debit, credit, failed and reversal each completed 10 validated fresh sessions with one digest per case: 40 validated reading calls and zero probes. All 41 recorded inference events were `ON_DEVICE` on `nano-v4-full`, with one SDK call per event. The gate then refused at the fee case with `marra.EngineError`. The cause is inferred; this receipt does not record the fee model decision. No specific raw fee choice is claimed as observed.

### Run 2

`reading-gate-run2.json`, SHA-256:

`A1230431095487FCDC9D70B8181BE3F28878415D068845EF20BF2BA762512D0F`

The receipt planned 130 reading calls and 20 probes. All eight original cases completed 10/10 validated fresh sessions with identical canonical hashes and digests within each case: 80 validated reading calls and zero probes. Seven cases were model-decided from allowed sets of 2–4 choices; the fee-only singleton was code-decided. All 81 recorded inference events were `ON_DEVICE` on `nano-v4-full`, with one SDK call per event.

The next case, `debit-additional`, failed its expected-decision assertion on run 0. Its recorded raw decision was `{"decision":"debit:included"}`. This is observed evidence that the model selected the wrong fee treatment, despite selecting the debit kind. The gate outcome was failed, not a full pass.

Runs 1 and 2 requested STABLE / ONLY_ON_DEVICE with temperature 0, topK 1 and seed 42. Their aggregate `allCallsOnDevice` flag is false because the planned gate was incomplete; the recorded inference events above were all on-device. No entropy result is claimed.

### Runs 3 and 4

Both receipts are failed receipts. Each is kept unchanged and stands alone; neither is spliced with any other run.

| Run | Receipt | SHA-256 |
| --- | --- | --- |
| 3 | `reading-gate-run3-busy.json`, held privately by the owner | `74DAEBA7DDD6E95710BFCE4757BE73A9A68117DCBA2EC6A0D79E6C8D94ACF047` |
| 4 | `reading-gate-run4-busy.json`, held privately by the owner | `47ABB4E0BC17D13CA9DC696A126E9F8A1E7B1C1D8E869AFF4341AB22C8B24402` |

Both used the same APK and the same 13-case fixture, about five minutes apart. Each is schema 2 and planned 130 reading calls and 20 probes. The aggregates are identical in both runs:

- **Readings.** 130/130 validated reading calls. Each of the 13 cases completed 10 fresh sessions with a single digest. Twelve cases were model-decided and `fee` was code-decided.
- **Probes.** 14 of 20 probes validated. All 10 temperature-0 probes gave one distinct output. Temperature-1 seeds 0–3 gave 4 distinct outputs.
- **Inference events.** 145 were recorded with one SDK call each. All 144 accepted events were `ON_DEVICE` on `nano-v4-full`.
- **Failure.** The 145th SDK call, the temperature-1 probe with seed 4, failed. Each receipt records only `failureType: com.google.firebase.ai.type.FirebaseAIOnDeviceUnknownException`, outcome `failed` and `pass: false`. The run logs show the cause chain: ML Kit `GenAiException` `[ErrorCode 9]`, from AICore error code `9-BUSY`.

Google documents code 9 as app usage quota, or as background use, remedied by retrying later. The failure fell at the same call position in both runs after 144 back-to-back calls, so call volume is the inferred cause, not the seed. Neither receipt is a pass, and neither certifies the gate.

### Declared probe retry policy (receipt schema 3)

`ReadingGateTest` now declares this constant before the run and writes it to the receipt as `probeRetryPolicy`:

`{"retryOn":[9],"maxRetriesPerProbe":3,"minWaitsMs":[15000,60000,240000],"readingsRetry":0}`

- **Probes only.** Only an entropy probe whose cause chain holds a typed ML Kit `GenAiException` with `ErrorCode.BUSY` (9) is retried. This is the same detection `NanoTeacher.complete` uses. Timeouts, cancellations and every other error still fail at once.
- **Waits.** A probe is retried at most 3 times, each time with a new on-device model instance. Retry *n* waits at least `max(SDK retryDelay, [15 s, 60 s, 240 s][n])`, measured on a monotonic clock. A fourth BUSY fails closed.
- **Checks across the wait.** The foreground epoch is captured once per probe and checked across every wait. Foreground, epoch and availability are re-asserted before each retry.
- **Readings.** Readings stay zero-retry: `NanoTeacher.completeFresh` has no retry for READING, and reading calls carry no `busyAttempts`.
- **Receipt records.** Each probe call records `busyAttempts`, as `{errorCode, retryDelayMs, waitedMs}` entries. Each retried BUSY attempt keeps its own `inferenceEvidence` row, with `outcome: "busy"`, `errorCode: 9` and a null source. A fourth BUSY is not retried. It ends the probe and is recorded as an `outcome: "failed"` row with `errorCode: 9` and no `busyAttempts` entry, so busy rows always equal `busyAttempts` entries. The receipt also records the total as `probeBusyAttempts`.
- **Pass condition.** `calls` still holds the 150 planned calls. A pass needs 150 accepted `ON_DEVICE` evidence rows, plus exactly `probeBusyAttempts` busy rows.
- **Seed validator.** `firebase/seed/receipt.mjs` checks the policy, each attempt and the reconciliation of all three counts.

The reason is that the failure is a documented, retryable quota signal at a fixed call volume. It is not a model, source or validation failure. A bounded wait that is declared before the run and recorded per attempt keeps that evidence visible. An unbounded or silent retry would hide it.

Before run 5, this policy had not run on hardware. Run 5 and the release run above exercised it successfully. A probe can wait up to 240 s at once and 315 s in total, so the device must stay awake through those waits; a pause fails the run closed through the epoch check. No JVM test exercises the instrumentation retry loop, because that test is not host-runnable.

## Gate fixture and contract

The fixture retains all 13 IDs and their hand-fixed kinds. Each case requires 10 fresh sessions, followed by the 20 entropy probes under the declared BUSY retry policy above: 130 + 20 accepted calls. Receipt reading-call entries carry `feeModeSource: "code"` and `modelFeeModeVerified: false`; `decidedBy` describes selection from the kind choices, not verification of fee treatment.

| Case | Expected kind | Fee mode | Allowed-set size | decidedBy |
| --- | --- | --- | ---: | --- |
| debit | debit | none | 2 | model |
| credit | credit | none | 2 | model |
| failed | failed | none | 3 | model |
| reversal | reversal | none | 4 | model |
| fee | fee | none | 1 | code |
| loan_due | loan_due | none | 3 | model |
| token | token | none | 3 | model |
| kopa-slice | debit | none | 2 | model |
| debit-additional | debit | unknown | 3 | model |
| debit-included | debit | unknown | 3 | model |
| credit-included | credit | unknown | 2 | model |
| credit-unknown | credit | unknown | 2 | model |
| reversal-additional | reversal | unknown | 4 | model |

The fixture and instrumentation were host-tested and compiled before run 5. The four failed historical runs do not certify the revised code; the complete release pass is recorded at the top of this page.
