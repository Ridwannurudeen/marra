# Hosting deployment plan

Status, 29 Nov 2026: the inert release pair from public commit `71257d4` was redeployed Hosting-only to `marra-aad9c` at about 15:45 UTC: reader https://marra-aad9c.web.app and companion https://marra-aad9c-explain.web.app. Three unallowlisted runs of the unchanged live walk failed at `desk`, 5/9 each, with HTTP 403; with a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build. The override was removed. The earlier `7336731` 9/9 is historical. Ordinary signed-in desktop Chrome exchanged with HTTP 200 without the allowlist. This pass does not establish a real judge's browser score. See [the current hosted record](HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026). Rules, Remote Config and App Check enforcement were not touched. The signed APK passed its audit checks and P4 chain and is published as [release v0.1.0](https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.0). The commands below document the procedure and require fresh approval for another deployment.

## Register the two origins

Choose two distinct HTTPS origins for the reader and companion. In the selected project's Google Cloud console, create or review score-based Web reCAPTCHA Enterprise keys with the corresponding domain names. Register both Web apps with the Enterprise provider in Firebase App Check and supply the matching public site keys. Do not add localhost to a production key. Configure the reader's selected Firebase Auth domain and authorized domains for its eventual sign-in flow. Register any chosen custom Hosting domains before building the final origins. Follow [Firebase's Enterprise provider setup](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider).

The companion needs its own Web app registration in the same selected project. Domain registration, Hosting publication and enforcement changes are separate owner actions. Keep Firestore enforcement behind the production device gate in [JUDGE-RUN](JUDGE-RUN.md); this plan does not enable it.

## Create sites and apply targets

The commands below use PowerShell 7.3 or newer, Node 24 or newer, and the installed, locked Firebase CLI 15.37.0. Start at the repository root with an owner-authorized Firebase CLI account. Replace every placeholder with a reviewed owner value. Use the judged project identified in [JUDGE-RUN](JUDGE-RUN.md). Obtain explicit approval for these exact project and site targets before running the commands.

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$repoRoot = (Get-Location).Path
$cli = Join-Path $repoRoot 'web/node_modules/firebase-tools/lib/bin/firebase.js'
$projectId = '<PROJECT_ID>'
$readerSite = '<READER_SITE_ID>'
$companionSite = '<COMPANION_SITE_ID>'
$readerUrl = "https://${readerSite}.web.app"
$companionUrl = "https://${companionSite}.web.app"
Set-Location (Join-Path $repoRoot 'firebase')
node $cli hosting:sites:create $readerSite --project $projectId
node $cli hosting:sites:create $companionSite --project $projectId
node $cli target:apply hosting reader $readerSite --project $projectId
node $cli target:apply hosting unknown $companionSite --project $projectId
```

For existing sites, verify their ownership and use only the two target-apply commands. For custom domains, replace `$readerUrl` and `$companionUrl` with their exact HTTPS origins before building. Review `.firebaserc`: `reader` must map to the reader site and `unknown` to the separate companion site under the selected project. Keep `--project` explicit on every command. The checked-in placeholder mapping does not constitute a real registration. [Firebase multisite targets](https://firebase.google.com/docs/hosting/multisites)

## Build the reviewed production pair

Use a clean checkout and a shell containing the owner-reviewed public registration values. These settings are public client configuration, not signing material. Never place private captures, debug tokens or signing keys in either public root. A build that detects development App Check configuration must stop; do not weaken that check.

```powershell
Set-Location (Join-Path $repoRoot 'web')
$env:VITE_FIREBASE_MODE = 'production'
$env:VITE_FIREBASE_PROJECT_ID = $projectId
$env:VITE_FIREBASE_APP_ID = '<READER_WEB_APP_ID>'
$env:VITE_FIREBASE_AUTH_DOMAIN = '<REGISTERED_AUTH_DOMAIN>'
$env:VITE_FIREBASE_API_KEY = '<READER_PUBLIC_API_KEY>'
$env:VITE_APP_CHECK_SITE_KEY = '<READER_ENTERPRISE_SITE_KEY>'
$env:MARRA_UNKNOWN_PARENT_ORIGIN = $readerUrl
$env:MARRA_UNKNOWN_COMPANION_ORIGIN = $companionUrl
$env:MARRA_UNKNOWN_APP_ID = '<COMPANION_WEB_APP_ID>'
$env:MARRA_UNKNOWN_API_KEY = '<COMPANION_PUBLIC_API_KEY>'
$env:MARRA_UNKNOWN_APP_CHECK_SITE_KEY = '<COMPANION_ENTERPRISE_SITE_KEY>'
npm.cmd run typecheck
npm.cmd run build
npm.cmd run build:unknown
```

Stop on any nonzero exit. Keep cloud fallback disabled unless the exact approved B2 receipt and its independent digest are supplied using the [companion release procedure](../web/UNKNOWN-COMPANION.md#evidence-required-for-release). With `MARRA_UNKNOWN_B2_SHA256` unset, the companion is inert. When a digest is supplied, a missing, stale or invalid receipt stops the build. Do not manufacture a digest to make it pass. Changes to reader sources, engine sources or the hashed build inputs invalidate prior evidence.

The build creates `web/dist`, `web/dist-unknown`, their sibling nginx policies and immutable Firebase-local staging revisions. Review `firebase/firebase.json` after both builds. Its selected header values must match the generated policies, its targets must remain `reader` and `unknown`, and its public roots must point at the corresponding pinned revisions. Production reader headers must have no emulator connections. The predeploy check rejects an emulator reader for a live project and refuses changed staged bytes. Keep the previous reviewed build, policies, mapping and result receipt available.

## Deploy Hosting only

Review the final source commit, two static inventories, policies, target mapping and rollback with the owner. Obtain explicit approval for the exact deployment. From the same shell:

```powershell
Set-Location (Join-Path $repoRoot 'firebase')
node $cli deploy --only 'hosting:reader,hosting:unknown' --project $projectId
```

Stop if either predeploy check fails. Never use a bare `firebase deploy`: this configuration also includes Firestore Rules and Remote Config. This command does not approve those releases, change App Check enforcement, sign an APK or submit a hackathon entry.

## Verify the deployed origins

With the exact generated `firebase.json` from that build still selected, run the unchanged browser walk against the two HTTPS origins. Use installed Chrome with a working local English voice. Choose an existing private result directory outside this repository and every served root.

```powershell
Set-Location (Join-Path $repoRoot 'web')
$env:JUDGE_BASE_URL = $readerUrl
$env:JUDGE_COMPANION_URL = $companionUrl
$env:JUDGE_REPORT = '<EXISTING_PRIVATE_DIRECTORY>/hosted-judge-live.json'
npm.cmd run test:judge
```

For an independent local rehearsal, remove both URL variables in a separate clean shell, set an external `JUDGE_REPORT` path and run the same command. Local mode starts only `demo-marra-web` emulators and requires the pinned Firestore emulator already cached, JDK 21 and installed Chrome. It does not need a logged-in Firebase CLI.

Acceptance is all nine steps passing with zero diagnostic counts, including CSP, App Check/Firebase errors, failed same-origin requests, hosts outside the connection list, redirected hops, CORS failures, sign-in, application writes and model calls. Four native local speech starts and completions must include the practice amount. The report records fixed fields, counts and hashes; it omits headers, provider bodies and tokens. Listen to practice independently before filming.

The live walk stays signed out and uses invented built-in data and fresh local browser storage. It may perform the Enterprise exchange needed by the configured SDK, with genuine preflight and response validation. A local pass does not establish live App Check attestation, third-party challenge-frame compatibility, a production Firestore server read, B2 cloud inference or P5. A provider request the monitor cannot safely authorize fails the walk; preserve that result and investigate instead of suppressing the counter.

The reader link in [JUDGE-RUN](JUDGE-RUN.md) serves `71257d4`; its three unallowlisted `desk` failures (5/9, HTTP 403), unchanged 9/9 walk with a temporary, disclosed IP allowlist, and historical `7336731` 9/9 are recorded separately. The signed APK passed its audit checks and completed P4 with stated limits. Its download link remains pending.

## Rollback and emergency disable

The installed CLI has `hosting:disable`; it has no `hosting:rollback` command. If the reviewed rollback action is to stop publication, obtain owner approval and disable the affected site or both sites:

```powershell
Set-Location (Join-Path $repoRoot 'firebase')
node $cli hosting:disable --site $readerSite --project $projectId
node $cli hosting:disable --site $companionSite --project $projectId
```

Disabling stops new Hosting traffic; it does not erase an already installed service worker or its cached reader. Check the disabled origin from a fresh browser profile. **Clear local data** erases private knowledge and storage while retaining a public offline reader. To remove an installed copy from a test profile, unregister that origin's service worker and clear its browser site data. Disabling does not revert Firestore Rules, Remote Config or App Check enforcement. To resume publication, rebuild the previous independently reviewed source and configuration, review its generated pair, and obtain approval for its Hosting-only deployment. Re-run the live judge against the restored origins.
