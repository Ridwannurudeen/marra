# Release evidence audit

Run of 28 Nov 2026 on emulator demo builds, superseded for the hosted pair: these artifacts do **not** qualify for an all-pass release certificate. There were 34 checks passing, 2 failing and 2 blocked. The reader was an emulator-configured demo and the sideload APK was unsigned. No signing sidecar was written. No deployment, device action or real Firebase request was performed in that run.

## Public commit and signed APK, 29 Nov 2026

The static audit of the reader and inert companion dists from `71257d4` plus the signed `sideloadRelease` APK gave **37 pass and 1 blocked**. `web.enterprise-provider` remains blocked by design. All APK checks passed; APK SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`. The current deployment's three unallowlisted provided-URL walks failed at `desk`, 5/9 each, with an HTTP 403 Enterprise exchange. With a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build; the override was removed. The earlier `7336731` 9/9 remains historical. Ordinary signed-in desktop Chrome exchanged with HTTP 200 without the allowlist. The controlled comparison strongly supports headless reCAPTCHA score rejection, but does not establish a real judge's browser score. See [the current hosted record](HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026) for hashes, times and proof limits. No all-pass certificate is claimed.

## Earlier hosted pair, 29 Nov 2026 (`7336731`, historical)

The static audit of the deployed reader and inert companion built from `7336731` gave **37 pass and 1 blocked**, `web.enterprise-provider`, by design. A static scan cannot prove the asynchronous provider exchange. The [live hosted walk](HOSTED-JUDGE-REPORT.md#first-live-hosted-walk-29-nov-2026) passed 9/9 with one successful reader-origin Enterprise exchange and its served-build hash matched the audited dist. This does not certify a signed Android APK or the full P5 device flow. The 28 Nov artifact table below remains historical evidence.

## Source and verification

Original implementation: `982c34651c7d827c04af3f5f6feda889978cc49b`. The subsequent false-positive corrections in `a616af6c09229ede020673f4e2501f1788e18528` were extended after independent review found equivalent serialized and executable forms that could still pass. Final correction commit: `9cecfac88f54be9f92d730954802211de97a29b1`. Both independent reviews cleared the final runtime, and the root ran the complete suite before commit.

The final root-run suite passed **250/250 tests, zero skipped**, including the real SDK signing fixture. Node 24.22.3, JDK 21 and Android SDK build-tools were available. The real unsigned APK signing check ran and correctly returned blocked; apksigner was not missing.

Correction files: `tools/release-audit/scan.mjs`, `web.mjs`, `test/fixes.test.mjs` and `test/review.test.mjs`. No app source, frozen P1 scorer or recorded cases were changed by these audit corrections.

The tests cover restrictive document and nginx CSP intersections, serialized and encrypted PEM bodies, app-side debug writes versus SDK reads/constants, Android XML debug bindings, mapped loopback and demo hosts, and six Firebase emulator connector names. Imported values follow lexical identity; shadow parameters and unrelated ordinary members stay clear. Unsupported forwarding, named function values and unresolved local connector callables block certification. Quoted and computed destructuring keys cannot hide them. Inline HTML is bound using the same in-memory JS source model. Sensitive settings retain detection across physical and nested serialized forms, long values, comments and multiline quotes; equality guards and ordinary version metadata remain clear. Static JS string nodes are read from strictly decoded UTF-8 sources; HTML script and data bodies are separated before inspection. Regex literals, interpolated template prefixes and unrelated HTML prose cannot hide later stored data. Invalid source blocks an absence claim. Raw values and private artifact paths never enter the receipt.

Inspection is bounded. Exhausted serialized-view checks block dependent absence claims. The provider proof supports a closed synchronous installer/request subset, and otherwise reports blocked. This is static evidence with explicit limits, not proof of arbitrary program behavior.

## Final artifact run

Receipt UTC: `2026-11-28T17:36:19.937Z`. Overall result: **fail**, exit code 1. The canonical receipt `release-audit-root-final-20261128.json` is held privately by the owner. Its full-file SHA-256 is not recorded here; the tool and input hashes below are separate bindings.

Tool runtime SHA-256: `4d58bc38716fb3f0fd55ff59305cffeead3c9bc1f28e109fb6dc1e26cebd88cd`. Entry SHA-256: `36bd9a83ad5ea66bf2c82bba7463c140c70c07a4e621a5f5aa63ced733d972fe`. The receipt records all five runtime module hashes independently. Input directory hashes include each relative name, byte length and full file SHA-256; they are not ZIP hashes.

| Input | Bytes | SHA-256 |
| --- | ---: | --- |
| Unsigned sideload APK | 39,054,283 | `ea227f864cfbcd89ba8e23f30f5524ab3660eff91a8d5958c402960f2e28719d` |
| Reader nginx include | 3,590 | `7ccf04d4d605119e49657e04441f0b7f49238fcfd42078697f6ce64e096b2a9f` |
| Reader directory | 2,391,736 | `565e2c92f2ab9e4f506879a11c01563534d771b6e3ce2a07be7ea9109cb356c5` |
| Companion nginx include | 713 | `f99150979e2ebdd5a32d3b83251447d5378344510ff7a5526838f9bf600ec267` |
| Companion directory | 373 | `51766c3e68b25155e0392801823c752ad9c802b506d5d3ec224240efc1355c26` |

The APK is the frozen copy of the final SDK source build, with source marker `da7d73afdd056ed9106753ac9e9db81e8d1f4578-dirty`. The suffix records an unclean working tree; local documentation and evidence changes were present. The two web directories are the same isolated combined demo builds exercised by the 54 browser tests and the 9-step judge walk in [HOSTED-JUDGE-REPORT.md](HOSTED-JUDGE-REPORT.md). Local configuration files were not opened.

| Check | Result | Observation |
| --- | --- | --- |
| `apk.archive` | pass | 738 ZIP entries inspected. |
| `apk.backup` | pass | Verified; details in the receipt. |
| `apk.cleartext` | pass | Verified; details in the receipt. |
| `apk.debug-provider` | pass | No matching evidence in supported static views. |
| `apk.debug-token` | pass | No matching evidence in supported static views. |
| `apk.debuggable` | pass | Verified; details in the receipt. |
| `apk.dotenv` | pass | No matching evidence in supported static views. |
| `apk.engine-assets` | pass | 37 canonical assets match source bytes. |
| `apk.manifest` | pass | aapt2 and built-in AXML readers agree. |
| `apk.permissions` | pass | Sideload flavour; RECEIVE_SMS present. |
| `apk.play-integrity` | pass | Manifest application reaches the production Firebase initializer that installs Play Integrity for the new Firebase app |
| `apk.private-key` | pass | No matching evidence in supported static views. |
| `apk.public-api-key` | pass | Public registration key; hash only, informational. |
| `apk.service-account` | pass | No matching evidence in supported static views. |
| `apk.signing` | blocked | Unsigned APK |
| `unknown.contents` | pass | Verified; details in the receipt. |
| `unknown.csp` | pass | Verified; details in the receipt. |
| `unknown.debug-provider` | pass | No matching evidence in supported static views. |
| `unknown.debug-token` | pass | No matching evidence in supported static views. |
| `unknown.dotenv` | pass | No matching evidence in supported static views. |
| `unknown.enterprise-provider` | pass | Inert companion document with no network connections |
| `unknown.layout` | pass | Verified; details in the receipt. |
| `unknown.private-key` | pass | No matching evidence in supported static views. |
| `unknown.production-config` | pass | No matching evidence in supported static views. |
| `unknown.public-api-key` | pass | No matching evidence in supported static views. |
| `unknown.service-account` | pass | No matching evidence in supported static views. |
| `unknown.source-maps` | pass | No matching evidence in supported static views. |
| `web.contents` | pass | Verified; details in the receipt. |
| `web.csp` | fail | Demo reader permits emulator connections; rejected for production. |
| `web.debug-provider` | pass | No matching evidence in supported static views. |
| `web.debug-token` | pass | No matching evidence in supported static views. |
| `web.dotenv` | pass | No matching evidence in supported static views. |
| `web.enterprise-provider` | blocked | Static proof requires one plain module entry and a closed synchronous installer, provider and request path |
| `web.private-key` | pass | No matching evidence in supported static views. |
| `web.production-config` | fail | Demo/emulator configuration detected. |
| `web.public-api-key` | pass | No matching evidence in supported static views. |
| `web.service-account` | pass | No matching evidence in supported static views. |
| `web.source-maps` | pass | No matching evidence in supported static views. |

## Reproduce

Use the installed locked web parser dependencies and an existing output directory outside the repository. Point at the exact frozen artifacts, not stale workspace outputs:

```sh
node --test tools/release-audit/test/*.test.mjs
node tools/release-audit/audit.mjs --apk <unsigned.apk> --web-dist <reader-dist> --unknown-dist <companion-dist> --out <external-receipt.json>
```

Generated nginx includes must be the siblings `<reader-dist>.nginx.conf` and `<companion-dist>.nginx.conf`. A .sha256 certificate is written only when every check passes. Production configuration, owner-origin attestation and release signing remain necessary for a production release; the demo failure is retained honestly.

Hardest review point: keep supported static representations equivalent while preserving conservative blocked results whenever identity, policy admission or execution cannot be proved. Benign vendor constants must not hide real app-side activation or key bodies.
