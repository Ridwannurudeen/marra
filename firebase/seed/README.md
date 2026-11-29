# Admin settings and on-device model seed

Run these owner steps after reviewing this change. They contact the selected live project. Automated gates use only the local `demo-marra-rules` emulator; the reading manifest was seeded and verified on both projects on 29 November 2026; see [the reading-gate record](../../README.md#reading-gate-on-the-pixel-passed-29-nov-2026).

The seed creates only `settings/contracts`, `models/gemini-nano-stable-a`, then `settings/security`. Security enables contributions and is created last. Contracts use the exact fixture field set and reading-kind table, the explicit model key, empty `verifiedSenderNames`, U+001F for `us`, and U+001E for `rs`. The manifest requires a passing on-device reading-gate receipt; no model version or gate digest is selected by hand. No tariff, phrasebook, audio or reading documents are created.

## Owner setup

1. Install the [Google Cloud CLI for Windows](https://docs.cloud.google.com/sdk/docs/install-sdk#windows) using its installer, then open a new PowerShell window. Use an owner account with Firestore read/create/update access to both projects. Do not download a service-account key.
2. Use Node.js 24.12 or newer, enter the repository, and install the locked dependencies:

   ```powershell
   Set-Location '<path-to-marra-clone>'
   npm ci --ignore-scripts
   ```

3. Use a shell with `GOOGLE_APPLICATION_CREDENTIALS` and every emulator variable unset, including empty values. The entry point refuses any environment-variable name containing `EMULATOR`, as well as `GOOGLE_APPLICATION_CREDENTIALS`, before initializing the Admin SDK. Do not inspect or copy credential files. Authenticate using [Application Default Credentials](https://firebase.google.com/docs/admin/setup#initialize_the_sdk_in_non-google_environments):

   ```powershell
   gcloud auth application-default login
   ```

4. After `ReadingGateTest` passes on the Pixel, pull its receipt directory into the ignored `work/` folder (or a folder outside the repository) and choose the completed JSON receipt. These are owner commands; they have not been run by the seed tests:

   ```powershell
   New-Item -ItemType Directory -Force work | Out-Null
   adb pull /storage/emulated/0/Android/data/xyz.marra.android/files/reading-gate/ work/reading-gate
   $gateReceipt = Read-Host 'Path to the passing Pixel reading-gate JSON receipt'
   $modelKey = 'gemini-nano-stable-a'
   ```

   Keep the required `<receipt>.sha256` file beside the receipt; the gate writes it only on a pass. Do not edit the receipt or copy values into a manifest. The seed refuses `firebase/seed/fixtures/reading-gate-passing.json` and every receipt containing a `fixtureOnly` field, regardless of its value. A failed or incomplete gate cannot enable reading proposals. Keep pulled receipts and scratch files in `work/` or outside the repository.

5. Run the development project first. Always set its ADC quota project before its Node commands. [Quota-project configuration](https://docs.cloud.google.com/sdk/gcloud/reference/auth/application-default/set-quota-project) requires `serviceusage.services.use` on that project. Review the plan, apply it, and verify all three documents. Stop if any command fails; inspect the cause before continuing.

   ```powershell
   gcloud auth application-default set-quota-project marra-dev-r80
   node firebase/seed/seed.mjs plan --project marra-dev-r80 --model-key "$modelKey" --gate-receipt "$gateReceipt"
   node firebase/seed/seed.mjs apply --project marra-dev-r80 --model-key "$modelKey" --gate-receipt "$gateReceipt" --yes
   node firebase/seed/seed.mjs verify --project marra-dev-r80 --model-key "$modelKey" --gate-receipt "$gateReceipt"
   ```

6. After reviewing the development result, repeat for the judged project using the same reviewed receipt. Always switch its ADC quota project first:

   ```powershell
   gcloud auth application-default set-quota-project marra-aad9c
   node firebase/seed/seed.mjs plan --project marra-aad9c --model-key "$modelKey" --gate-receipt "$gateReceipt"
   node firebase/seed/seed.mjs apply --project marra-aad9c --model-key "$modelKey" --gate-receipt "$gateReceipt" --yes
   node firebase/seed/seed.mjs verify --project marra-aad9c --model-key "$modelKey" --gate-receipt "$gateReceipt"
   ```

7. When finished, [revoke the local ADC login](https://docs.cloud.google.com/sdk/gcloud/reference/auth/application-default/revoke):

   ```powershell
   gcloud auth application-default revoke
   ```

## Command behavior

`plan`, `apply` and `verify` require `--gate-receipt <path>` and `--model-key gemini-nano-stable-a`. Validation finishes once before any Firestore access, and the seed reuses that validated result. The JSON must have `schemaVersion` 2 or 3, no `fixtureOnly` field, `pass === true`, `outcome === 'completed'`, the matching model key, `allCallsOnDevice === true`, `temperatureZeroDistinctOutputs === 1`, an integer `temperatureOneDistinctOutputs > 1`, `device.serial === 'redacted'`, and `synthetic === true`. `plannedReadingCalls` must be an integer of at least 80 and `plannedProbeCalls` must equal 20. Both completed counts must equal their respective plans, and `calls.length` must equal their sum. Every call must report `validated === true`, `inferenceSource === 'ON_DEVICE'` and exactly the receipt's model version. Expanded reading plans are accepted when every planned call passes. That version must contain 1–128 ASCII letters, digits, dots, slashes, underscores or hyphens, matching the Rules identifier constraint. Other unknown receipt fields are ignored.

Schema 3 adds the declared entropy-probe BUSY backoff. `probeRetryPolicy` must deep-equal `{"retryOn":[9],"maxRetriesPerProbe":3,"minWaitsMs":[15000,60000,240000],"readingsRetry":0}`. Every call must be a `READING` or `ENTROPY_PROBE` call, matching the planned counts. A reading has no `busyAttempts`, or an empty array. Each probe has a distinct temperature and seed and a `busyAttempts` array of at most 3 entries. Each entry has `errorCode` 9, `retryDelayMs` null or a non-negative integer, and `waitedMs` of at least the larger of that delay and the policy wait for its position. `probeBusyAttempts` must equal the sum of those entries. `inferenceEvidence` must hold only `accepted` and `busy` rows. It needs exactly one accepted `ON_DEVICE` row with the receipt model version and `sdkCalls` 1 per call: 150 for the 130 + 20 gate. It also needs one busy row per busy attempt on the same probe, each with `errorCode` 9, null source and model, and `sdkCalls` 1. A schema-2 receipt keeps the checks above unchanged. It is still accepted because the gate never retried before schema 3, so a passing schema-2 receipt is zero-retry evidence. It is refused if it carries `probeRetryPolicy`, `probeBusyAttempts` or any `busyAttempts`.

The exact manifest fields are `provider: 'google-ai'`, `modelName: 'gemini-nano-aicore-stable'`, receipt-derived `modelVersion`, `requestedTemperature: 0`, `temperatureZeroVerified: true`, `enabled: true`, `checkedAt` and `gateDigest`. `checkedAt` comes from the receipt's valid UTC `finishedAt`, rounded down to Firestore's microsecond storage precision. It never uses the current clock. `gateDigest` is the uppercase SHA-256 of the original receipt bytes, including whitespace; the required `<receipt>.sha256` must match it exactly, with an optional trailing LF or CRLF newline. Receipt contents are not printed; only the derived digest and model version appear in the model diff, alongside the manifest's fixed public fields. The timestamp value is withheld from the diff.

`plan` is the default. It fetches all three documents, prints field-level differences, and changes nothing. Existing remote values and unexpected field names are fingerprinted instead of echoed, so remote data cannot disclose credentials, account emails or UIDs. Intended values remain visible for review. Arrays are ordered values; an absent document is shown through its missing fields.

`apply --yes` reads and compares **all three** documents before any write. Any differing existing document aborts with zero writes. Identical documents are no-ops. Missing documents are created separately, using `create()` exclusively, in contracts/manifest/security order. A concurrent create fails without replacement. All earlier prerequisites are checked again before each create. A later failure can leave a completed prefix; rerun `plan`, resolve the cause, then rerun `apply`. No automatic rollback or overwrite is performed.

`verify` reads all three documents and prints each actual canonical SHA-256 plus its intended digest and PASS/FAIL result. It exits with status 1 if any document is absent or differs; a missing document has no digest. For JSON data, canonical bytes are UTF-8 JSON without whitespace, with recursively sorted object keys, original array order and JSON string escaping, including escaped control separators. Unexpected Firestore references use a `$reference` representation containing project, database and document path; only its hash is printed. SDK failures report only a known gRPC or Admin SDK error code (`unknown` for an unrecognized code), never their potentially sensitive messages.

## Change an unused model key

Use `set-model-key` only before any reading documents exist, with other writers and administrative jobs stopped. It requires existing contracts, prints the field diff, and updates **only** `settings/contracts.modelKey` in a transaction. A change to contracts after the printed diff aborts. An identical key is a no-op but still checks for readings. Keys must be 1–128 ASCII letters, digits, dots, underscores or hyphens; `.`, `..` and IDs matching `__*__` are rejected. This command does not create or change a manifest, so a receipt is optional; if supplied, it must pass the same validation and key match. It does not register another model release. For example:

```powershell
$unusedModelKey = Read-Host 'Enter the reviewed, unused registry key'
gcloud auth application-default set-quota-project marra-dev-r80
node firebase/seed/seed.mjs set-model-key --project marra-dev-r80 --model-key "$unusedModelKey" --yes
```

The guard enumerates names through `readings.listDocuments()`, which [includes missing parents with descendants](https://cloud.google.com/nodejs/docs/reference/firestore/latest/firestore/collectionreference). This catches root documents, orphan subcollections and arbitrary privileged descendants without reading their payloads or requiring collection-group indexes. Enumeration errors abort the operation. This is a names-only enumeration outside the transaction's read set. It requires quiescent writers; it cannot exclude a simultaneous arbitrary Admin write. Client Rules still deny all settings and registry writes.

## Local gates

From the repository root in Git Bash, set JDK 21 and put its POSIX path first for each emulator command. These commands use only the local `demo-marra-rules` Firestore emulator with `firebase/firebase.json` and the repository's Rules source. Seed tests inject an Admin Firestore instance pointing at the emulator; the production entry point has no emulator bypass flag.

```bash
export JAVA_HOME='<JDK 21 home>'
export PATH="$JAVA_HOME/bin:$PATH"
npm run test:seed
```

```bash
export JAVA_HOME='<JDK 21 home>'
export PATH="$JAVA_HOME/bin:$PATH"
npx -y firebase-tools@15.37.0 emulators:exec --only firestore --project demo-marra-rules --config firebase/firebase.json 'node --test --test-concurrency=1 firebase/test/contract.test.mjs firebase/test/seed-model.test.mjs'
```

The lifecycle integration test starts with only the three intended documents. Using the existing fixture builders without applying their seed maps, teacher A commits, teacher B reveals the known preimage, both establish type quorum, A proposes a receipt-bound reading, and B blind-commits and reveals it to `confirmed`. Two new listener accounts then join and cast type and sender ballots. Separate cases deny proposals atomically when the manifest is missing or disabled. The existing namespace-shape tests cover direct reading roots, all five deployed child groups, deep unknown descendants and unrelated collection groups; no collection-group query is used.

Red-first evidence, recorded before adding the manifest to `intendedDocuments`: the complete lifecycle successfully committed/revealed the template and established type quorum, then failed at the reading proposal with `7 PERMISSION_DENIED` (`code: 'permission-denied'`), **1 test, 0 passed, 1 failed**. The red command used the same JDK environment:

```bash
npx -y firebase-tools@15.37.0 emulators:exec --only firestore --project demo-marra-rules --config firebase/firebase.json 'node --test --test-concurrency=1 --test-name-pattern=^only firebase/test/seed-model.test.mjs'
```
