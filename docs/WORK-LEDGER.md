# Preserved work and current integration

Reconciled on 2026-11-20 against Git history, the working tree and saved logs.
This ledger distinguishes previously verified milestones from ongoing work.

## Current published state

- `main`: `17b48c1`, the `v0.2.0` baseline.
- Development branch: `codex/sgp4-near-earth`, open PR #1; not merged.
- Verified milestone: `v0.3.0` at `a85cbd4323a9932601a5632f93f8b236d1067850`.
  Its final CI run 44425070199 passed all eleven suites and reproducibility checks;
  retained evidence: `logs/2026-11-18/final-ci-validation.log`.
- Subsequent verified component: deep-space epoch/time component, executable PNG,
  independent oracle tests, 256-case passing standalone report and failure traces.
  See `sgp4/DEEP-TIME.md`. This addition is now included in `npm test`,
  aggregate build/rebuild checks and CI artifact lists. Full twelve-suite acceptance passed for `f37d138` in CI run 44834509587.
  A fresh review completed and its two contract/test findings were addressed;
  the earlier interrupted review remains recorded in the development log.
- Full SDP4, lunar/solar dynamics, resonance propagation, TLE parsing and SGP4
  observer geometry remain unfinished. The checkpoint does not advance the tag.

| Milestone | Git evidence | Executable / checks |
|---|---|---|
| Earth/satellite circular program and two-body tracker | `d4dc42d`, baseline tag `v0.2.0` at `17b48c1` | `skyforge-orbit.png`, zoom PNG, `tracking/tracking.png`; 574 circular tests, 574 exact-output equivalence cases, full colored-block coverage, 80 tracking cases |
| Near-Earth SGP4 epoch | `1ac8735`, evidence `9249c84` | `sgp4/epoch.png`; 82 cases |
| Zero-B* time propagation | `5ca2fb7`, evidence `94ed3e2` | `sgp4/secular.png`; 134 cases |
| Variable atmosphere component | `b6bcf2d` | `sgp4/atmosphere.png`; 218 cases |
| cc1/cc2 component | `bdb548f` | `sgp4/drag.png`; 120 cases |
| cc4/cc5 component | `83d18df` | `sgp4/drag-ecc.png`; 520 cases |
| Full signed-B* integration | Checkpoints `ee0e31c`, `c3905de`; verified 2026-11-18 | `sgp4/full.png`, builder, listing, register/instruction maps; all 636 cases pass, retaining all original 451 |

All nine earlier suites have a saved passing manifest at
`logs/runs/2026-11-10T00-55-26-808Z/manifest.json`. The eight pre-existing PNG
files were rehashed on 2026-11-11 and match the pre-integration snapshot exactly,
retained in `docs/pre-integration-png-sha256.json`.
All nine earlier test files and the vendored interpreter were also compared
byte-for-byte with Git commit `83d18df`; every comparison passed.
Earlier development log entries and archived traces remain intact.

Current integration ownership and files:

- `sgp4/program.mjs` enables full mode without changing default/zero-drag modes.
- `sgp4/full-drag.mjs` emits the integrated drag calculation.
- `sgp4/wide-registers.mjs` emits split storage for wide intermediates.
- `sgp4/full-build.mjs` produces the PNG and audit artifacts.
- `sgp4/full-test.mjs` independently checks published states, signed-B* grids,
  boundaries, seeded cases and error packets. It never imports the assembler.
- Build, sequential test, reproducibility and CI artifact lists include full mode.
- `sgp4/FULL.md` states the current validation status and executable interface.
- `docs/DEVELOPMENT-LOG.md` and `logs/2026-11-11/` preserve observed failures.

Diagnostic `.work/` programs are not production runtime or acceptance evidence.
Useful failure records have been compressed into tracked logs. Reference state
generation remains test-only; no host language replaces the PNG computation.

The implementation, test and review agents encountered service usage limits on
2026-11-11. Their saved work was retained and inspected; the root agent continued
debugging and verification. The interrupted review is **not** a completed review.
No full-integration completion claim or release tag follows from partial tests.

Final acceptance was confirmed on 2026-11-18 from GitHub run 43756865368:
all eleven suites pass and all executable source pixels rebuild identically.
The 636-case report matches the final PNG hash; CI logs are preserved in
`logs/runs/2026-11-15T20-14-15-222Z/`. The separate local 633-case pre-guard run
also passed and is retained without attributing its results to the final image.
All review findings with concrete reproducers were addressed before acceptance.

## Lunar orientation accepted — 2026-11-20

Source 9ba039e, CI 44837670212: all thirteen suites and all eleven executable
image rebuilds pass. The lunar suite contains 353 valid and 8 invalid cases;
maximum component error 6.165933641444354e-8 at the fixed 5e-7 limit.
Independent review found no critical/important defects. The unit-circle diagnostic finding was subsequently resolved: all three pair
failure paths preserve detailed packets and identify the input in the assertion.
Permanent evidence: logs/runs/2026-11-20T23-34-05-986Z/ and sgp4/lunar-test-results.json.
All twelve pre-existing PNG files (including reference artwork) compare exactly
to bd015b8; shared production math and vendored interpreter are unchanged.
The next step is full dscom common coefficients. Periodic and resonance dynamics
remain unimplemented. This component is not a full SDP4 propagator.

## Diagnostics resolution accepted — 2026-12-11

Confirmed completed CI run 44838967301 for 007bf7b: fourteen suites pass, including
the failure-path regression for each of the three unit-circle pairs, and all
eleven executable images rebuild identically. Report and PNG hashes match.
Evidence: logs/runs/2026-11-20T23-44-57-164Z/ and
logs/2026-12-11/lunar-diagnostics-ci-validation.log. No review finding is deferred.

## dscom coefficient milestone accepted — 2026-12-11

Reviewed source 894a1ca passed CI run 48921922368: all fifteen suites and twelve
identical executable-image rebuilds. The new kernel returns all 24 coefficients,
solar/lunar s/z common terms and phases. All 320 cases pass: 292 valid inputs
(including 22 reference TLE epochs and 32 review-requested precision cases),
28 invalid inputs. Every valid input compares all 64 values with pinned Vallado.
Maximum coefficient error 1.029443863487245e-6 remains below the fixed 2e-6 limit.
Reports are matched to PNG SHA-256 838bfc0133b68469e02309414faf5f327f0e6d7ed029eb538664efac3df86ea9.
Evidence: logs/runs/2026-12-12T02-54-28-192Z/, logs/2026-12-12/ and
sgp4/dscom-test-results.json. Namespace collision failure and resolution are saved.
No findings remain deferred. Periodic corrections and resonance dynamics are next;
full SDP4 and propagated deep-space state verification remain unfinished.

## Periodic corrections accepted on 2026-12-12

[CI run 49041900997](https://github.com/Hermestheog/skyforge-piet/actions/runs/49041900997)
passed all 16 suites and reproduced 13 executable images at 0abbdab.
The dpper report matches PNG SHA-256
721fc24068474af0fbe855dd5f3638430f722da91f1ce3fab570d113257e548c.
Vallado comparisons covered 100 direct and 109 Lyddane cases, including
105 TLE-derived inputs. Another 54 cases verified error packets.
Maximum observed angular errors were 2.920e-8 and 1.754e-6 radians respectively
(rounded up). The J2000 example returned


    0 0 10974545 31014690 41030435 22364737 49614454

Logs are preserved in logs/runs/2026-12-12T23-46-09-281Z/. Both review findings have regression tests.

## Deep-space initialization accepted on 2026-12-12

[Run 49044736562](https://github.com/Hermestheog/skyforge-piet/actions/runs/49044736562)
verified source cabef34042425adae8246ec3734f7a02bc6abacb. All 17 suites passed
and 14 executable images rebuilt identically. The downloaded dsinit report
matched the local report field for field and the executable SHA-256
ac8c1bf17a36de98d4d04c0fcc8fb21e56eb65579726fa569df1ad8c0ef8f9b6.
Evidence is preserved in logs/runs/2026-12-13T00-17-12-631Z/ and sgp4/dsinit-test-results.json.

The suite compares 26 outputs per valid input across 95 nonresonant, 52
synchronous and 57 half-day cases. These include 22 TLE-derived examples.
Another 44 inputs check error handling. Maximum errors were 1.387e-11 for
secular rates, 3.556e-16 for harmonics, 4.374e-8 rad for phases and 2.386e-12
for xfact, rounded upward. Classification and integrator motion matched exactly.
The saved J2000 example executed directly in npiet and matched its report.
All 22 previous PNG and vendor files matched fc0221e byte for byte. The
cutoff precision and test coverage findings were resolved before acceptance.
Time integration and end-to-end deep-space state verification remain ahead.

## 2026-12-13 | Bounded dspace verification

[CI run 49118224515](https://github.com/Hermestheog/skyforge-piet/actions/runs/49118224515)
verified 5c7faccd5725b8485a3de35652c39f556af966e7. All 18 sequential suites passed
and all 15 images rebuilt identically. The report matches the local executable
SHA-256 1aae5b1b6bcd37382c6253fcfc7a4e87fe493d34b8f790d0ab1d0daf48948aa2.
The direct npiet half-day example at -129601 seconds matched all 12 report
tokens. All 23 earlier PNG and vendor files matched 2c44baa byte for byte.

The independent Vallado comparison passed for 68 nonresonant, 68 synchronous
and 66 half-day inputs, including 21 verification records at three times each.
All 48 error cases passed. Resonance class and complete-step time matched exactly.
Maximum absolute errors rounded upward were 8.281e-8 rad across angles,
1.018e-8 in eccentricity and 8.755e-13 rad/min across motion fields.
The phase-wrap regression passed with the original limits.

Evidence is in logs/runs/2026-12-13T13-56-29-898Z/ and sgp4/dspace-test-results.json.
This component starts at epoch and covers +/-48 hours with supplied recovered
motion and gravity rates. Drag, periodic corrections and final Cartesian output
still require integration into the deep-space path.

## 2026-12-13 | Integrated deep-space TEME verification

[GitHub Actions 49120468353](https://github.com/Hermestheog/skyforge-piet/actions/runs/49120468353)
verified 79db2f32c7b3bd7f5e66ffa1bf4f15dfda68e58a. All 19 sequential suites
passed, including 574 original equivalence cases and 636 near-Earth cases.
All 16 images rebuilt identically. Byte comparisons against 9b22568 confirmed
all 24 earlier PNG and vendor files were unchanged.

The integrated deep.png contains 589891 core instructions. Its SHA-256
be856f8e9c531752f83635b3800f60d487d3e038e08fcbad47567fc4a4cc65ce matches
the downloaded report. The first local run passed 130 comparisons and 41
rejections. Its archived report and the expanded CI report agree on every
overlapping output and the entire rejection set. The signed drag overflow
regressions pass with the original limits. No interpreter changes were needed.

All 426 Vallado comparisons passed across 68 nonresonant, 202 synchronous
and 156 half-day states. The 317 direct published comparisons are a subset.
All 41 input and geometry rejections passed. Maximum vector errors rounded
upward were 10.058 m and 5.013 mm/s against the encoded-input reference and
11.759 m and 5.015 mm/s against published vectors. Original TLE reference
errors were below 0.000009 m and 0.000853 mm/s. Input quantization alone
changed the reference by up to 8.656 m and 6.308 mm/s.

See logs/runs/2026-12-13T14-18-12-417Z/, sgp4/deep-test-results.json and
sgp4/DEEP.md. The validated scope uses ten integer inputs, +/-48 hours,
initial perigee at least 200 km and the documented element and state guards.
Raw TLE parsing, automatic near/deep selection and station tracking are
outside this image.

## 2026-12-13 | Unified executable accepted

[CI run 49123329610](https://github.com/Hermestheog/skyforge-piet/actions/runs/49123329610)
verified 71394a4bf0af3c7c6dc0ca85f2d43db14ca5e92d. All 20 suites passed
in unmodified npiet, including 574 original equivalence tests, 636 standalone
near-Earth cases and 467 standalone deep-space cases. All 17 images rebuilt
identically. All 25 pre-existing PNG and vendor files matched c6c0b82 byte
for byte. All 889869 instruction map entries matched the assembly.

The unified image hash 218982ad8e4e3ec5f393bd0e8316bda2139ed848c66115d2e8fe546fbfc707fd
matched the downloaded evidence. All 139 near-Earth and 364 deep-space
methods and state comparisons passed. All 47 rejection packets matched.
The 76 boundary cases include all 16 Q8 failures. A raw TLE cutoff would
misclassify 32 inputs. The separate 12000-case selector replay passed.
The two documented commands matched both the local direct output and CI.

All 421 published comparisons reproduced the corresponding standalone
integer vectors exactly. Maximum published Euclidean position and velocity
errors rounded upward were 45.082 m and 56.396 mm/s for 104 near-Earth
states and 11.759 m and 5.015 mm/s for 317 deep-space states. No tolerance
changed. See sgp4/UNIFIED.md for input bounds, sgp4/unified-test-results.json
for case evidence, sgp4/selector-audit-results.json for replay results and
logs/runs/2026-12-13T14-45-53-200Z/ for the sequential suite logs.

## 2026-12-13 | Native TLE to TEME verification

[CI run 49125879000](https://github.com/Hermestheog/skyforge-piet/actions/runs/49125879000)
verified b800e906717485d0e04f2658bd99eb70d2972a2a. All 21 sequential suites
passed, including 574 original equivalence checks and 550 numeric unified
checks. All 18 executable images rebuilt identically locally and in CI.
All 26 prior PNG and vendor files matched facd68e byte for byte. The 930326
mapped instructions matched the assembly, including 140 character reads and
two conditional CRLF paths.

The CI and local npiet runs agreed on all 439 state vectors and the 86
rejection cases. The report matches SHA-256
3f6c45ae480b0a79a9fa39c8302483f96962d12b263ba6bfbd67c86bd5416ac1.
The two examples matched the checked-in expected output. Direct probes
changing 3985 to 3986 on the near example's first line and changing the
second line ID to 06252 with a recalculated checksum both produced the
expected 1 0 0 0 0 0 0 0 packet.

All 116 near-Earth and 323 deep-space cases passed against Vallado. Maximum
Euclidean errors rounded upward were 45.082 m and 56.396 mm/s near Earth
and 11.759 m and 5.015 mm/s in deep space. All 421 published comparisons
matched the previous unified integer vectors exactly, including 73 labeled
checksum-only repairs for 33335. The three original malformed pairs failed
validation as expected. See sgp4/TLE.md, sgp4/tle-test-results.json and
logs/runs/2026-12-13T15-10-34-177Z/ for the evidence.

## 2026-12-13 — Native UTC station image

Added station.png, 6240 × 4588, 1026663 core instructions, SHA-256
0e0d24f0a467a2637d8fe5bb75fe8770b62c0960c2a68b84f76cf0078174bca9.
The millisecond option is confined to this image. Existing images retain
whole-second interfaces. Added the rebuild target, sequential npiet suite,
CI evidence paths and two runnable examples. See [station model](../sgp4/STATION.md)
and the longitude regression in the development log.

## 2026-12-13 — Station verification complete

[CI for 6dd6c0f](https://github.com/Hermestheog/skyforge-piet/actions/runs/49132434399) reproduced all 19 build targets and
passed [22 sequential suites](../logs/runs/2026-12-13T16-12-39-779Z/manifest.json).
The [station results](../sgp4/station-test-results.json) cover 544 packets.
The initial directory copy needed the recursive flag. The retry preserved
the complete new run directory without replacing prior logs.

## 2026-12-13 — First sampled pass above a mask

Synced PR #4 at 9121023 and retained both investigations. Added native
Piet return paths to the renderer. The [pass image](../sgp4/PASS.md)
contains 1049662 mapped instructions, 172 input guards and two repeat
pointers in a 7595 × 3978 PNG. Each search uses one orbital method.
The earliest sampled pass, clipped boundaries, time offsets, azimuths,
peak elevation, range, shift and evaluation count form a 13-integer packet.
See the development log for the corrected deep entry index and smoke cases.

## 2026-12-13 — Pass prediction regression evidence

Both the [PR run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49141215242) and the
[push run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49141205687) passed at e67043f.
The [24-suite manifest](../logs/runs/2026-12-13T17-34-56-806Z/manifest.json)
records zero exit codes. The [numerical report](../sgp4/pass-test-results.json) matches the saved CI artifact.

## 2026-12-13 — Adaptive multi-pass prediction

[Schedule program](../sgp4/SCHEDULE.md) built with 1058578 mapped
instructions, 173 input guards and one print detour per method in an
8046 × 3732 image. It computes step lengths, stores scan state under a
disposable propagation frame, emits an event row and resumes the scan.
The completion record distinguishes empty windows from invalid runs.
See the development log for the saved-frame fix and archived test
assumption failures. Kept the existing single-pass executable and suite.

## 2026-12-13 — Adaptive schedule verification

The [push](https://github.com/Hermestheog/skyforge-piet/actions/runs/49156885013) and
[PR](https://github.com/Hermestheog/skyforge-piet/actions/runs/49156895209) runs passed at b59eec7. The
[manifest](../logs/runs/2026-12-13T20-02-53-747Z/manifest.json)
contains 25 successful suites. See [verified schedule results](../sgp4/SCHEDULE.md#results-at-b59eec7).

## 2026-12-13 — Native Sun and Earth-shadow geometry

Added [eclipse.png and protocol](../sgp4/ECLIPSE.md), 7158 × 4484,
1160551 mapped instructions and 171 input guards. The corrected image
SHA-256 is 1365f5f3e8da15ebd5b8e23263375a294b3b2cbfdb4a10d46e58df8d9151bbd0.
Includes an instantaneous mode, adaptive contact prediction, station
angles and a conservative optical candidate flag. Preserved the failing
grazing packet and the original investigation in the development log.

## 2026-12-13 — Solar verification evidence

Both [push](https://github.com/Hermestheog/skyforge-piet/actions/runs/49164517318)
and [pull request](https://github.com/Hermestheog/skyforge-piet/actions/runs/49164527101)
checks passed at 9d1bbbd. The [26-suite manifest](../logs/runs/2026-12-13T21-14-05-206Z/manifest.json)
records no failures. All 18 earlier SGP4 reports matched the saved
files byte for byte, and all 574 original equivalence cases passed.
The [time and geometry comparisons](../sgp4/ECLIPSE.md#results-for-9d1bbbd)
cover 30 contacts, 21 valid packets and 12 rejected or failed runs.
All 33 npiet outputs matched the checked replay exactly, including the
invalid completion line after decay. Maximum contact discrepancy was 123 ms.
The solar disc estimate differed by at most 0.423 percentage points
rounded up against independent projected disc overlap.

## 2026-12-13 — Integrated optical pass predictor

[optical.png](../sgp4/OPTICAL.md) has 1184745 mapped instructions,
174 input guards and 8501 × 3876 pixels. SHA-256
d5f41eb9d294decd4a1683311e406d42b8408a83cf62b0d997b246c17cf43601.
The schedule format gains a signed twilight threshold. Each event gains
three station Sun elevations and two boundary reason fields. Original
schedule, pass and eclipse executables retain their protocols.

## 2026-12-13 — Optical prediction regression evidence

Both [push](https://github.com/Hermestheog/skyforge-piet/actions/runs/49189179330)
and [pull request](https://github.com/Hermestheog/skyforge-piet/actions/runs/49189191043)
runs passed at 3a5c08a. The [27-suite manifest](../logs/runs/2026-12-14T01-06-13-425Z/manifest.json)
records zero failures. All 574 original equivalence checks passed.
All 19 earlier SGP4 reports were byte-identical. The archived run uses
the CI runner's UTC directory timestamp.

The [optical report](../sgp4/optical-test-results.json) matches every
input and output integer from the checked replay across 29 packets.
Ten valid searches yielded 13 windows and five more had no eligible samples.
Fourteen invalid or failed runs returned the error footer. The independent
reference confirmed all 39 event samples and all boundary reason codes.
Largest differences were 215 ms for an edge, 70 ms for a near-Earth peak
and 1574 ms for a deep-space peak. See [results](../sgp4/OPTICAL.md#results-for-3a5c08a).

## 2026-12-13 — Native apparent magnitude

Built [magnitude.png](../sgp4/MAGNITUDE.md) from 1,271,809 core instructions.
The shared search now accepts a different score. The original elevation
objective would put the near example's peak about 43 seconds early.
A second subtlety is that a faint sample can precede a short bright
interval. The scan keeps the fine cadence throughout geometric access.
The limit uses micromagnitudes before rounding to the displayed precision.

The checked replay passed 19 valid and 14 invalid packets with 14 windows,
including a calibration and limit shift of +0.500, negative magnitudes,
a sub-30-second window and split access. The largest magnitude difference
at returned times was 0.000527 against the floating-point model. These
are synthetic photometry checks. All executable pixels rebuilt identically.
All 25 previous PNGs and seven vendor files matched 454d0a1 byte for byte.

## 2026-12-14 — Native magnitude verification

[Push](https://github.com/Hermestheog/skyforge-piet/actions/runs/49209866319) and
[PR](https://github.com/Hermestheog/skyforge-piet/actions/runs/49209879706)
checks passed for b7d4238847e2b56e80e70ba3cf64e7e932ad6e1c.
The [archived run](../logs/runs/2026-12-14T04-08-21-607Z/manifest.json)
contains 28 successful sequential suites, including 574 byte-identical
original/redesigned runs. All 20 earlier SGP4 reports matched byte for byte.
The new PNG SHA-256 is
`0ceea838a6882d506648941c84cb6762af36b949ab14e9dedd755e04f475ec1d`.

The [npiet report](../sgp4/magnitude-test-results.json) matched every
input and output integer from the local replay. The independent reference
confirmed 14 windows and all 42 start, brightest and end samples across
19 valid packets. All 14 invalid packets returned the error footer.
Maximum differences were 232 ms for an edge, 92 ms for a near-Earth
peak, 736 ms for a deep-space peak and 0.000527 magnitude at returned times.

## 2026-12-14 — Moon vectors and lunar avoidance

[moon.png and moonlight.png](../sgp4/MOONLIGHT.md) share one fixed-point
lunar routine. Offline npiet passed 933 valid vectors and eight rejects.
The 928 NASA JPL DE441 grid comparisons gave a maximum direction difference
of 0.299973°. Both Horizons API responses included TDBMUT diagnostic lines
before the ephemeris. Preserve them in the hashed raw files and read only
the records between the SOE and EOE markers.

The integrated checked replay passed 10 valid and 10 invalid packets,
including nine windows and direct JPL checks at seven unique peak times.
The largest separation difference against the Vallado-based reference
was 0.000973°. The final pixel rebuild passed. All 26 prior PNGs and
seven vendor files were byte-identical to 4f3bf20.

## 2026-12-14 — Lunar verification in unmodified npiet

[Push](https://github.com/Hermestheog/skyforge-piet/actions/runs/49332255024) and
[pull request](https://github.com/Hermestheog/skyforge-piet/actions/runs/49332288483)
checks passed on e526e32a69bba2e354047d115931b09cf9059337.
The [archived run](../logs/runs/2026-12-14T16-17-46-663Z/manifest.json)
records 30 successful sequential suites, including the original 574
byte-identical equivalence cases. All 21 earlier SGP4 reports and the
local [Moon vector report](../sgp4/moon-test-results.json) matched CI
byte for byte. All 20 [integrated packets](../sgp4/moonlight-test-results.json)
matched the checked replay in every input and output integer. The
independent reference confirmed all 27 event samples in nine windows.
DE441 checks cover 928 grid dates plus seven distinct peak times.

## 2026-12-14 — SkyForge Piet 1.0.0-rc.1 feature freeze

Freeze the implementation at e526e32 and its evidence at ee7cc36.
The [audit guide](RC1-AUDIT.md) records scope, limitations, reproducibility
and the independent review protocol. The annotated tag carries the full
audit commit ID. Keep main unchanged and withhold the final release.

Git integrity checks passed. All 54 tracked gzip archives decompressed.
All 52 diagnostic archives matched their uncompressed SHA-256 sidecars.
The ignored tracking, epoch and zero-drag traces each matched an existing
archive. Retain both the original TLE evidence and the independent review.
The checksum inventory uses canonical Git bytes to preserve original CRLF
inputs while handling platform line endings in historical logs.
