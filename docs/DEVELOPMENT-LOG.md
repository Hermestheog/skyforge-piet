# Development log

Keep this history. Append findings and corrections; do not rewrite failed work
as if it passed on the first attempt. Record unexpected behavior even when it
turns out to be a tool/environment issue. Never include credentials or tokens.

## 2026-11-06 — executable circular-speed prototype

**Request:** Compute an orbital quantity in an actual executable Piet PNG, then
validate it using an unmodified third-party interpreter.

- Chose circular Earth-orbit speed, whole m/s, radius in km, mu=398600.
- Original PNG: 599 instructions, 601×11 pixels. SHA-256:
  `6cc02d3ffde1d64147ac90b01d4b4e249ecfc9ff5ae7e7fdf73ea1ca9c29ad3e`.
- Windows npiet 1.3a failed before execution with **Illegal System DLL
  Relocation**. Its old Cygwin runtime could not load on this host. Switched to
  unmodified npiet 1.3h, compiled with libpng inside Linux Docker.
- Shell downloads initially failed DNS inside the restricted sandbox; approved
  network access resolved it. WSL inventory showed Docker Desktop only.
- Factored the squared-speed division into quotient and remainder to avoid a
  large constant and preserve 32-bit compatibility in the first program.
- The initial test failed because the PNG did not exist. After implementation,
  all **574 numeric checks passed**; a PNG-only mount also returned 7546 for 7000.

## 2026-11-06 — Earth/satellite executable artwork

**Request:** Preserve all behavior while making the executable blocks resemble
Earth and an orbiting satellite; do not hide the old strip under a picture.

- Built 660 illustrated instruction tiles. All 597 original computational
  instructions remain in order: 401 in Earth, 148 in the ring, 48 in the satellite.
  The old strip's two final routing instructions were replaced with layout turns.
- Added 63 stack-neutral padding and 138 push/pointer routing instructions.
- New PNG: 944×730. SHA-256:
  `5df9d055f88ad23f30c758647b8ad06239cb70c4871038824b462ee51a77d09d`.
- **Timeout investigation:** running the original suite and equivalence suite
  concurrently caused the 6× PNG case to exceed the original five-second limit.
  Isolated timings were 104 ms (base) and 2912 ms (6×). This was resource
  contention, not wrong numerical output. Kept the PNG and timeout unchanged;
  sequential rerun passed all 574 checks. Suites must run sequentially.
- Direct old/new comparison passed all 574 cases. Real-trace coverage found
  all 1529 colored components / 122045 colored pixels executed. A reviewer
  independently checked transitions and operation order.

## 2026-11-06 — standalone repository and two-body tracker

**Request:** Start the full simplified tracking pipeline and publish a public
repository named `Hermestheog/skyforge-piet`. SGP4 is explicitly a later stage.

- Created a separate local repository, preserving the existing SkyForge working
  files. User selected a public repository.
- GitHub authentication looked invalid inside the sandbox. With approved
  network access the existing login worked; no credentials were changed.
- Wrote failing PNG-level tests first (`Executable tracking PNG must exist`).
- Model: elliptic two-body Earth orbit, e<=0.5, time +/-one day, rotating spherical
  Earth, explicit epoch Earth angle, ENU look angles, range rate, Doppler.
- The assembler emits Piet; the floating-point reference is test-only.

### BUG-001 — input parser is narrower than the stack

**Finding:** Upstream npiet 1.3h uses `int c` and `%d` for `in(number)`, despite
using `long` stack storage. A 10 GHz carrier cannot be entered directly in Hz.

**Fix:** Enter carrier in integer kHz (0..10000000). All input fields now fit
signed 32-bit. Piet performs the necessary unit arithmetic. Document the units
in the contract; test both carrier bounds and out-of-range values.

### BUG-002 — roll silently truncates wide values

**Observed failure:** equatorial zenith velocity y was 0 instead of approximately
7546049 mm/s. The trace showed `speed4=0`, `root=43300`, `range=12904`.

**Root cause:** both directions of npiet's `roll` use an `int val` temporary.
Although arithmetic uses 64-bit longs, moving wide stored values through roll
truncates them. The interpreter was not patched.

**Fix:** Keep persistent registers signed 32-bit. Evaluate large square-root
radicands as temporary expressions instead of storing them. Scale CORDIC vectors
by 8 rather than 1000000. Keep carrier in kHz. Wider temporary operands are only
shifted, never selected as the transported value by roll. Arithmetic still
requires a 64-bit build. The wide EOF sentinel is discarded or triggers an
error branch before it can become a transported register.

### BUG-003 — incorrect inclined-orbit matrix entry

**Observed failure:** the polar north-pole case reported azimuth 90000 instead
of the undefined sentinel -1. Its position was `(0,7000000,7000000)`; expected
`(0,0,7000000)`.

**Investigation:** initially suspected trig error near a pole. Improved sine
range reduction to [-pi/2,pi/2] and clamped its result to [-1,1], but the test
still failed. A full trace showed `ic=1` (scaled near-zero cosine) while
`qy=100000000`; that isolated the rotation matrix, not the inverse trig.

**Root cause:** qy incorrectly applied cos(i) to the sin(Omega)sin(omega) term.
It must be `cos(Omega)cos(omega)cos(i) - sin(Omega)sin(omega)`.

**Fix:** Corrected the matrix entry. Kept the useful trig range-reduction change.
The polar and inclined/eccentric tests now cover this regression.

**Preserved evidence:** `logs/2026-11-07/polar-matrix-failure.trace.txt.gz` is the
actual pre-fix interpreter trace, not a reconstruction. It corresponds to PNG
SHA `56247409c081c5e1d3ac22d4368b4083970cacbb96830350c5ec1b392f409d12`.
Archive filenames use UTC; this development entry uses the user's local date.

### Tooling stumble — build error followed by stale-image test

A missing closing parenthesis in the trig clamp caused a JavaScript syntax
error during assembly. A subsequently issued test command ran the previous
PNG and reproduced its old polar failure. Fixed the syntax and made dependent
test dispatch conditional on successful assembly. CI and the rebuild checker
also fail immediately when assembly fails.

### First green tracking run

The initial 40 valid + 26 invalid/EOF cases passed in unmodified npiet. Largest
observed coordinate component error was 14.596 m, range error 6.623 m, velocity
component error 8.271 mm/s, range-rate error 5.491 mm/s, and Doppler error
1.023 Hz. These are sampled errors against the simplified model, not universal
bounds or SGP4 accuracy claims.

Expanded the suite to exercise every physical EOF branch and malformed tokens.
Final suite results and publishing/CI outcomes are recorded below as they finish.

### Complete local verification

The sequential full command passed: 574 original checks, 574 original/artwork
equivalence checks, full colored-block coverage, and 80 tracking cases (40 valid,
40 invalid/EOF/unreadable tokens). Each of the twelve physical EOF branches was
executed. Both approaching and receding Doppler signs are represented.

**Parser caveat:** npiet uses C `%d` semantics and may accept a numeric prefix
before trailing garbage, especially in the final field. The contract requires
integer tokens and explicitly documents that limitation; tests do not claim
strict tokenization beyond the underlying interpreter.

## Ongoing logging convention

Final independent review found no remaining substantive defects. The reviewer
also flagged the numeric-prefix parser caveat; documentation was aligned with
the actual C parser. Rebuilding in the Docker Node environment reproduced every
pixel of all three executable PNGs, with identical source hashes.

Two documentation patch attempts were rejected atomically (duplicate target
operations and a mismatched context). The affected files were inspected and
the patches reapplied; no executable artifacts changed.

For each finding, record: observed symptom, exact case, expected/actual values,
root cause or current hypothesis, fix, regression coverage, and status. Keep
superseded hypotheses visible. `npm test` saves per-suite output and a manifest
under `logs/runs/<UTC timestamp>/`; ignored live traces can be archived with
`node scripts/archive-trace.mjs <source> <label>` when they explain a finding.

## 2026-11-07 — public publication and CI

Published [Hermestheog/skyforge-piet](https://github.com/Hermestheog/skyforge-piet)
as a public repository, with `main` as default branch. Initial source commit:
`d4dc42df6acd6d4ee049f82019afa3fea847273f`.

[First GitHub CI run](https://github.com/Hermestheog/skyforge-piet/actions/runs/42383657340)
**passed** in 1m13s, including the unmodified interpreter build, pixel-for-pixel
reassembly, all 574 original checks, 574 equivalence comparisons, artwork
coverage, and all 80 tracking tests. Test logs were uploaded even-on-failure
by design; this run's per-suite logs and manifest were downloaded into
`logs/runs/` for permanent Git history. A complete passing eccentric-case trace
is archived as `logs/2026-11-07/first-passing-ci-eccentric.trace.txt.gz`.

CI emitted an informational notice about the `ubuntu-latest` migration to Ubuntu
26. It did not affect this run. The Docker-based interpreter and pixel rebuild
check remain the reproducibility boundary.

The initial whitespace check flagged whitespace in the unmodified upstream
npiet source/license. It was intentionally retained to preserve source hashes;
the project's own files passed `git diff --check` excluding `vendor/`.

Added AGENTS.md and CONTRIBUTING.md to carry the user's logging preference into
future work. The follow-up commit adds only guidance, publication notes and CI
evidence; it uses `[skip ci]` because no executable source or tests changed.

## 2026-11-07 — tagged baseline and first SGP4 epoch kernel

Published annotated tag and release
[v0.2.0](https://github.com/Hermestheog/skyforge-piet/releases/tag/v0.2.0)
at `17b48c1cdce51e1f820f38913a765013bab827ef`, with the circular artwork and
two-body tracking PNGs as release assets. Started `codex/sgp4-near-earth` from
that commit; the stable baseline remains separate.

Implemented `sgp4/epoch.png`: WGS-72 un-Kozai initialization, generalized Kepler
solution, J3 long-period and J2 short-period corrections, and TEME vectors at
t=0, all computed by Piet instructions. The first domain is deliberately bounded:
6.5–17 rev/day, eccentricity 0–0.25, inclination 0–170 degrees. Elapsed-time
propagation, drag coefficients and deep-space terms are not implemented.

Pinned the independent upstream SGP4 port and published TLE/vector files at
`aholinch/sgp4` commit `552cb1489a52c3023ae70cb6c7e239e84c5950fe`. Recorded
source paths, SHA-256 hashes and license; test runs check hashes before use.
The reference is not imported by the assembler or used by the PNG runtime.

The initial red test failed with `SGP4 epoch executable PNG must exist`; its
actual output is preserved in `logs/2026-11-07/sgp4-epoch-initial-red.log`.
After assembly, all 82 cases passed in unmodified npiet: nine published epoch
vectors, 52 valid cases total and 30 rejected inputs. No numerical failures were
observed in that first run. The predeclared tolerances remain 20 m and 20 mm/s;
observed maximum component errors were 2.951859 m and 3.814783 mm/s.

Executable SHA-256:
`09b74bac128ca7b087c7d6721781d886be2d2dddd4015bbdf568273e64788c3c`.
The image is 4516×604 pixels and emits 89,441 core instructions, with six
physical EOF/unreadable-input branches. A full Vanguard execution trace is
archived as `logs/2026-11-07/sgp4-epoch-vanguard-first-pass.trace.txt.gz` with
its uncompressed hash in the adjacent metadata file.

Numerical design decisions retained for later work:

- The original square-root routine has a deliberately small result domain.
  SGP4 semimajor axes in Earth radii need a larger scaled result, so the new
  kernel supplies a separate 31-bit-result root without changing baseline code.
- The J3 longitude coefficient contains `1 + cos(inclination)` in its
  denominator. Near 180 degrees, the current fixed-point format loses precision;
  that region is explicitly rejected rather than silently evaluated.
- At t=0 the secular and drag time terms vanish. Passing epoch vectors therefore
  provides no evidence for nonzero-time propagation. Small drag coefficients
  require wider precision before that phase can be implemented.
- The generalized Kepler correction clamp is emitted defensively, but the
  bounded eccentricity domain does not require its ±0.95-radian branch. The
  initial plan's request to exercise that branch is deferred with wider-domain
  work; current tests exercise the solver across the accepted domain.

## 2026-11-08 — resume, review and regression verification

The first independent-review attempt stopped at a service usage limit and
produced no findings. On resumption, a fresh whole-branch review completed with
no blocking math, runtime, test-independence or documentation findings. It
recommended requiring the exact nine published satellite IDs rather than only
a minimum fixture count; that assertion was added without changing the PNG.

Pixel-for-pixel reassembly passed for all four executable images. The first
full-suite attempt on resumption did not start: Docker reported the missing
`dockerDesktopLinuxEngine` named pipe, and no Docker process was running.
Started the installed Docker Desktop in the background to restore the existing
test environment. This was an infrastructure interruption, not a numerical test
failure; no executable or tolerance was changed to address it.

After Docker became ready, the complete sequential `npm test` run passed:
574 circular checks, 574 exact-output equivalence comparisons, 100% colored
artwork coverage, 80 two-body tracking cases and 82 SGP4 epoch cases. All five
suite exit codes are zero in `logs/runs/2026-11-08T19-46-42-329Z/manifest.json`;
the corresponding stdout/stderr logs are retained beside it. The SGP4 maxima
match the first run. `git diff v0.2.0` confirms no changes to the original PNGs,
original test file, baseline directory, or tracking implementation/artifacts.

Pushed implementation commit `1ac873585b422cd2f1f67c70c06f1566ebecd995` and
opened [draft PR #1](https://github.com/Hermestheog/skyforge-piet/pull/1).
The connected GitHub integration could read repository metadata but its PR
creation call returned HTTP 403, `Resource not accessible by integration`.
The existing authenticated GitHub CLI successfully created the same authorized
draft PR. No repository permissions or token scopes were changed.

[The SGP4 PR CI run](https://github.com/Hermestheog/skyforge-piet/actions/runs/42517013604)
passed all steps at implementation commit `1ac8735`: unmodified interpreter
build, pixel-identical reassembly, all five test suites and evidence upload.
The returned job/step status is preserved in
`logs/2026-11-08/sgp4-epoch-first-ci.json`. This independently reproduces the
local run on GitHub's Linux runner. The complete public job log is retained as
`logs/2026-11-08/sgp4-epoch-first-ci.log`. The PR remains a draft for continued SGP4
development; `main` and the v0.2.0 baseline tag are unchanged.
Raw CI log whitespace is retained, including timestamped blank lines with trailing
spaces; the project's source/documentation whitespace check excludes that archive.

## 2026-11-08 — nonzero-time SGP4 with explicit zero drag

The user requested continued development after discussing the fixed-point
arithmetic. Added `sgp4/secular.png`, a second executable SGP4 image accepting
the six mean elements, elapsed seconds within ±86400, and an explicit B* field.
Only B*=0 is supported; positive and negative nonzero values are rejected.
This is the near-Earth zero-drag subset, not atmospheric-drag support.

The assembler now has an opt-in secular mode. Default assembly reproduces the
epoch PNG's existing SHA-256 exactly. The new image adds higher-precision
un-Kozai initialization and the J2/J2-squared/J4 secular rates for mean anomaly,
argument of perigee and node, then uses the existing periodic reconstruction.
Most geometry stays at 1e8 scale; mean motion uses 1e10 and small rate
corrections use 1e12. Large unwrapped mean angles are reduced before storing
them, preserving npiet's signed-32-bit roll constraint. The largest high-scale
mean-motion product remains below signed 64-bit within the input domain.

Test-first evidence: the new test initially failed with `SGP4 zero-drag
executable PNG must exist`; actual output is retained in
`logs/2026-11-08/sgp4-secular-initial-red.log`. The first assembled image passed
98 valid cases and 36 rejected inputs with no observed numerical failures.
Tests include negative/positive time, ±one-day boundaries, tiny eccentricity,
phase wrapping, unsupported B*, and each of eight input failure branches.
Fixed preimplementation limits remain 20 m / 20 mm/s per component; measured
maxima were 3.147844 m / 3.881826 mm/s. The complete first test output is in
`logs/2026-11-08/sgp4-secular-first-pass.log`.

Reference distinction: the independent upstream implementation was verified
against 158 original published rows, including 149 nonzero-time rows, with each
original TLE's B* unchanged. The PNG itself is compared with vectors recomputed
by that verified oracle with B*=0. Those recomputed vectors are not claimed to
be the original published drag-affected trajectories.

New executable: 6094×492 pixels, 91,907 core instructions, eight error branches.
SHA-256: `48a9a2948971e9e4aa41fd6243323d94601a27037472a6091a3401398a86d419`.
A full execution trace for Vanguard with B*=0 at +86400 seconds is archived as
`logs/2026-11-08/sgp4-zero-drag-vanguard-day-first-pass.trace.txt.gz`, with
adjacent metadata and the uncompressed content hash.

Independent review found no blocking math, overflow, test-independence or
documentation issues. Its suggested hardening was applied: the oracle test
now requires exactly 149 nonzero-time rows plus nine epoch rows, rather than
merely requiring more than 100 nonzero-time rows. No physics or numerical
tolerances changed in response to review.

Full regression verification passed after the review change: all six suites
exited zero in `logs/runs/2026-11-08T20-10-40-607Z/manifest.json`, with complete
suite logs retained beside it. This includes the 574 original checks, 574
exact-output comparisons, full artwork coverage, 80 tracking tests, 82 epoch
tests, and 134 zero-drag propagation tests. Pixel rebuild verification passed
for all five executable images. The original circular, tracking and epoch PNGs,
their generated artifacts and existing numerical test results remain unchanged.

## 2026-11-09 — zero-drag milestone publication verified

Implementation commit `5ca2fb77555ef9a93e5fb3e6a8c3e4b28ed366ae` is pushed to
[PR #1](https://github.com/Hermestheog/skyforge-piet/pull/1), whose description now
covers the epoch kernel and B*=0 time propagation. [GitHub CI run 42519147945](https://github.com/Hermestheog/skyforge-piet/actions/runs/42519147945)
passed every step: unmodified npiet build, all five image rebuilds, all six test
suites and evidence upload. Its job/step summary and complete public job log
are preserved in `logs/2026-11-09/sgp4-zero-drag-ci.json` and `.log`.

The previous optional attempt to run the documented example command did not
execute: automatic approval review hit a service usage limit. The review
explicitly said this was an inability to complete review, not a determination
that the action was unsafe. No approval mechanism was bypassed. On resumption,
the same command passed normal approval and ran successfully with networking
disabled and the repository mounted read-only. Its direct npiet output was:

```text
0 -938574 -6268186 -4294031 7536102 -427138 989870
```

No JavaScript test runner supplied those values. The command read the eight
integers from `examples/sgp4-vanguard-zero-drag-day.txt` and executed
`sgp4/secular.png` directly. No code, PNG, test threshold or reference fixture
changed during this publication verification. Atmospheric drag remains the
next physics milestone; nonzero B* is still rejected by this executable.

## 2026-11-09 — atmosphere initialization component

Added a separate executable `sgp4/atmosphere.png` for the altitude-dependent
s4/qoms24 parameters and the simplified-drag flag. It follows the pinned
Vallado sgp4init block, including strict 98/156/220 km thresholds. It accepts
perigee in metres; deriving that input inside the full propagator is future
integration work. Nonzero B* propagation remains unsupported.

The initial test failed because the executable PNG was absent; actual output
is retained in `logs/2026-11-09/atmosphere-initial-red.log`. The first image
passed 214 valid and four invalid cases in unmodified npiet, with thresholds
fixed before implementation. No numerical failure was observed. The image has
629 emitted instructions and measures 472x161 pixels. A scaled-square sequence
avoids overflowing a direct fourth power. The component is included in the
sequential test runner and reproducible-image check; previous images are intact.

Independent review found no blocking issues. All seven suites passed; logs are retained in logs/runs/2026-11-09T23-13-10-598Z/. Atmosphere PNG SHA-256: 45d99db161341d4aca32ee0605515d27dabd74655c6d84326030bff4c19c4cc4. The review suggested adding the hash directly to future test reports; this entry records it for this run.

## 2026-11-09 — first cc1/cc2 drag coefficient kernel

Added sgp4/drag.png, a bounded coefficient kernel using recovered orbital
quantities and signed B*. It does not yet implement drag-affected propagation.
The initial missing-image test and first numerical failure are preserved under
logs/2026-11-09/drag-coefficient-*.log.

First failure: input 8000000 0 0 529401726 -1000000 returned cc2=3708;
reference was 3714.7985423622117 in scale 1e11. The fourth-power coefficient
was rounded prematurely at scale 1e9. Raising that internal scale to 1e11
fixed the failure without changing the predeclared tolerance (5 output units
plus 0.01%). All 99 valid and 21 invalid coefficient cases then passed.
The domain keeps perigee >=200 km, so the fixed s=78 km atmosphere applies.
Further coefficients and propagation integration remain future work.

Full eight-suite regression passed, with all exit codes zero in
logs/runs/2026-11-09T23-28-00-506Z/manifest.json. All seven executable images
rebuild identically. The independent review attempt hit a service usage limit
and returned no findings; it must not be counted as a completed review.
Manual arithmetic review confirmed the coefficient scales against the pinned
formula. Using d=aR-78km and the perigee bound gives ae<=d-122km;
this bounds the 1e11-scaled coef below 8e8 throughout the declared domain.
The coef*mean-motion product is consequently below 6e17, within int64.
This manual review supplements the numerical tests, not an independent review.

## 2026-11-09 — cc4/cc5 eccentricity drag milestone

Added a separate drag-ecc.png with cc4 and cc5, preserving the previous cc1/cc2
PNG and tests. It takes argument of perigee as a sixth input and outputs cc2,
cc1, cc4, cc5 at documented fixed-point scales. The first test failed for the
missing image; its output is retained in drag-ecc-initial-red.log. The assembled
image passed 495 valid and 25 invalid cases at unchanged tolerances. No numerical
failure was observed in this increment.

Independent review completed successfully for cc1/cc2/cc4/cc5 formulas and bounds.
It found a documentation error in DRAG.md's canceled expression: the denominator
must be a*R-R-s, not a*R-s. The code already subtracted R+78km correctly. Fixed
the documentation only; no executable behavior changed in response to review.
Nonzero-B* state propagation is still not implemented by these kernels.

## 2026-11-10 — integrated nonzero-B* propagation work

The user explicitly requested completion of the integrated propagation path,
not another isolated coefficient milestone. The implementation and independent
test tasks are proceeding under `docs/superpowers/plans/2026-11-09-full-drag.md`.
An initial test-agent attempt stopped at a service usage limit before producing
files; neither implementation nor test task remained active on resumption.
The tasks were restarted with separate ownership of production code and tests.

Verification must distinguish original published trajectories from input
quantization: B* is supplied at scale 1e9, and time as whole seconds. Published
fractional-minute rows that cannot be represented exactly must not be compared
against rounded-time output as if their epochs were identical. Both normal and
simplified drag branches, variable atmosphere and higher-order terms are required.
Deep-space SDP4 remains a separate scope. No integrated-completion claim is made
by this entry; numerical and regression outcomes will be recorded below.

All nine regression suites passed, including 520 new cases. Full run logs and zero exit codes are retained in logs/runs/2026-11-10T00-55-26-808Z/. All eight executable images rebuilt identically. Existing PNGs and test results remain unchanged.

## 2026-11-11 — integrated drag precision and error-path investigation

The first actual npiet integration run failed satellite 29141 at 100 minutes:
the velocity y error was 105.446 mm/s, above the predeclared 100 mm/s limit.
The exact input, reference, output and image hash are archived in
`logs/2026-11-11/full-drag-first-precision-failure.trace.txt.gz`.
Retaining higher-order time terms at scale 1e10 instead of 1e8 allowed the
subsequent run to pass all 104 directly comparable published original-B* states.
This is a partial result, not an integrated-suite pass.

The second image (SHA-256
`7f1b1cd019b0a6d38f4593c1986f20b13683aa4a146bd9b3e52d4580d0843479`)
still failed three seeded valid cases and four expected-error cases. One later
invalid case also emitted a divide-by-zero diagnostic. The seven numerical
failures, including exact inputs and expected/actual outputs, are archived in
`logs/2026-11-11/full-drag-second-run-failures.trace.txt.gz`.
Thresholds remain 100 m and 100 mm/s per component. Investigation is ongoing.

Reinspection of unmodified npiet confirms its roll operation uses an `int`
temporary for the element moved across the stack boundary; other shifted stack
elements remain `long`. The compiler's register reads usually move the requested
element across this boundary. Consequently a wide newly stored intermediate may
appear correct until a later read truncates it. A numerical diagnostic that
truncates every set is useful for finding risks but is not an exact interpreter
model and is not acceptance evidence. All acceptance tests execute the PNG.

## 2026-11-11 evening / 2026-11-12 UTC — wider arithmetic and broader review

The root agent resumed saved implementation work after all three agents reached
a service usage limit. Their partial work was inspected, not discarded or
treated as completed review. Agents later resumed after service became available.
`docs/WORK-LEDGER.md` reconciles earlier commits, executable images, tests and logs.

Introduced runtime Piet register storage in three base-1e9 limbs to avoid npiet's
int32 roll temporary while preserving signed-64-bit values. A dedicated actual
npiet test passes 14 values, including both signed-64-bit extrema, after stack
movement and replacement. Its first fixture lacked the input prefix required by
the existing renderer and failed assembly with `Overlap 34,90`; adding an input
guard to the fixture fixed that harness error without changing the renderer.

Staged division by psi and sqrt(psi) avoids rounding psi^3.5 prematurely.
The intermediate image `5e9c1f471d3baae77940e8c668b8a2e60b24ec15298afba46ec34bb033e27bbe`
passed all 401 valid cases in actual npiet, then failed an expected decay/error
case for satellite 29141 at -86400 seconds. This failure is preserved in
`logs/2026-11-12/full-drag-wide-storage-error.trace.txt.gz`.
Its D4 multiplication overflowed int64 before scaling; moving the small X factor
earlier fixed this in diagnostic execution. Quotient/remainder multiplication
also avoids forming oversized unscaled products. Simplified-branch invalid
eccentricity is checked before squaring enormous time terms on the error path.

A broader diagnostic campaign used 200 seeded cases across the entire signed
B* interface, revealing 15 further failures. The diagnostic source and failures
are archived under `logs/2026-11-12/full-drag-*.trace.txt.gz`; these are diagnostic
evidence, not interpreter acceptance. The independent suite now preserves all
451 original cases and adds 144 domain corners and those 15 exact regressions:
525 valid plus 85 invalid cases, with unchanged 100 m / 100 mm/s tolerances.

Independent read-only review identified three blockers: eta-family ordinary
registers overflow at allowed high-motion/high-eccentricity corners; the final
mean-angle product can exceed int64 before division (stress seed 26); and early
coefficient rounding loses about 44 ppm in seed 31 before time amplification.
The reference formula structure otherwise matched the reviewed implementation.
These findings are being resolved; neither partial published-vector success nor
the diagnostic pass establishes full-domain completion.

## 2026-11-15 — requested unfinished checkpoint

The user explicitly requested saving current progress and continuing. This is
an unfinished development checkpoint, not a passing milestone or release tag.
The latest saved whole-suite run is
`logs/runs/2026-11-12T00-03-19-486Z/manifest.json`: all nine prior suites and the
14-value wide-register suite passed; integrated propagation failed an added
high-motion/high-eccentricity corner. The old failing image and exact failure
are compressed under `logs/2026-11-15/` for reproducibility.

The suite now contains 625 cases (540 valid, 85 invalid), retaining all earlier
cases and adding 15 polar-apogee regressions. The saved implementation adds
normalized eta geometry, a zero-drag bypass and higher coefficient/atmosphere
precision. It assembles successfully into image SHA-256
`ccf489a18c8f523cf56cddaf3513fdcf14ac23c31290e5f1ae45934d2a459c33`.
Syntax and oracle preparation pass. Actual interpreter validation of this image
remains outstanding; previous partial runs must not be attributed to it.

Checkpoint `ee0e31c` was pushed to the public development branch. GitHub run
43753754380 rebuilt identical pixels and passed prior suites, then failed
satellite 22312 with encoded B*=-499490 at +86400 seconds: y=1028396 m versus
1028517.335516965 m, error 121.335516965 m. The validation log excerpt is retained
in `logs/2026-11-15/checkpoint-ci-validation.log`. The draft PR describes the
checkpoint as unfinished. The GitHub connector could not update PR metadata
(403); the existing authenticated gh CLI performed the authorized update.

Independent range probes confirmed two additional numerical holes, beyond the
625-case checkpoint. For `[1698885868,0,0,0,0,1800000,-1,1]`, the oracle returns
a valid state but the normalized ratio is about 166.67 and the 1e11-scaled
coefficient exceeds int64. For
`[1699125370,10000,0,0,0,1800000,-1,1]`, the oracle returns a valid state despite
an extremely small a-s; normalized geometry can handle it, while the older
singularity guard rejects it. The eight time/B-sign combinations are now
regressions, bringing coverage to 633 cases (546 valid, 87 invalid). Probe source
and exact oracle outputs are archived under `logs/2026-11-15/`. No thresholds or
prior cases were removed. Dynamic coefficient scaling and precision fixes remain
in progress.

The complete checkpoint interpreter run collected four failures; exact outputs
are archived in `full-drag-checkpoint-all-failures.trace.txt.gz`. Subsequent
diagnosis traced the remaining precision loss to the original 1e10 recovered
mean motion and 1e8 axis. Full mode now independently recovers drag geometry at
higher precision using split integer constants and a cube-root search. The
existing secular/periodic kernels and their images remain unchanged.

Range fixes normalize eta, retain four coefficient scales, and use safe scaled
products for the J2 drag terms. The first adaptive implementation still overflowed
the J2 products at a 600 m atmospheric distance; staged multiply/divide fixed the
wrong success/error decisions. Higher-precision mean-motion recovery then removed
the residual 174.5 m error in that regression.

Review also identified three unrepresentable-coefficient/product cases near the
atmospheric singularity. All three are rejected by the pinned oracle and are
retained as regressions. Runtime guards now reject a normalized ratio above 50000,
oversized scaled coefficients and unsafe B*, time, X or eccentricity products,
with harmless substitutes on the error path. The conservative numerical guards
are documented as part of the bounded kernel's contract, not hidden as physical
SGP4 error codes. No prior valid case or tolerance was removed.

The final read-only review found its concrete blockers addressed and approved
proceeding to interpreter validation; it is not a formal all-inputs range proof.
All 636 diagnostic cases pass. Candidate image SHA-256
`8ff515a97fd916105d7dd649bc60c0ab0f3c9f74d6d93a15bcf416678f7cc432`
contains 259877 emitted instructions, 6094x1316 pixels. Actual interpreter
acceptance of this candidate is still required before declaring the milestone.

## 2026-11-18 — integrated signed-B* acceptance confirmed

GitHub run 43756865368, for source commit
`c3905de578669ea544891b8607f0783b383cf780`, passed all eleven sequential suites
in unmodified npiet 1.3h and rebuilt every executable image identically.
The final suite passed 546 valid and 90 invalid cases, including 104 direct
published states with original B*. Maximum component errors were
76.09114730358124 m and 53.48300000000745 mm/s, below the original 100/100 limits.
The downloaded report's hash was checked against the actual final PNG:
`8ff515a97fd916105d7dd649bc60c0ab0f3c9f74d6d93a15bcf416678f7cc432`.
All eleven manifest exit codes are zero; evidence is permanently retained in
`logs/runs/2026-11-15T20-14-15-222Z/` and `sgp4/full-test-results.json`.

The older local 633-case image also passed all suites; its report is separately
archived under `logs/2026-11-18/` because its image hash differs from the final
guarded image. No results were silently transferred between builds.

This completes the bounded near-Earth nonzero-B* integration milestone. It does
not implement deep-space SDP4, TLE parsing, UTC conversion or SGP4 station
geometry, and does not establish a formal accuracy bound for all encodable
inputs. Numerical range rejections and measured test accuracy are explicit in
`sgp4/FULL.md`. Earlier executable images, test files, interpreter source,
failure records and milestone commits remain preserved.

## 2026-11-20 — Git reconciled; epoch foundation checkpoint

Untracked epoch source, executable PNG, assembly/map, report and failure traces
are preserved as a checkpoint after v0.3.0. The initial J2000 fixture used
4.894961212735793 radians instead of the pinned formula's 4.894961212823059
(67310.54841 sidereal seconds). Correcting the fixture retained the fixed 5e-8
runtime tolerance. That failure and the subsequent missing-PNG red test are
archived under logs/2026-11-19/.

Fresh assembly reproduced PNG SHA-256
9a2da0aa693c0884d5636ba9cd3e6500b9d6bfc5901ed33e2ac67b905cb66e6c.
Fresh unmodified npiet Docker execution exited zero: 248 valid, 8 invalid cases,
33 millisecond-quantized TLE epochs; maximum error 2.5609993237196704e-8 radians.

The baseline comparison initially failed on a final CRLF in full-test.mjs.
Inspection confirmed only line-ending differences in: sgp4/full-test.mjs.
All 29 selected baseline PNG/test/vendor files match v0.3.0, with
line endings normalized only for text comparison; PNG and vendor bytes are exact.
No baseline file was rewritten to satisfy the check.

The attempted independent reviewer hit a service usage limit without completing
a review. Review and aggregate build/rebuild/test/CI integration remain pending.
This standalone result is not full-regression acceptance of the new component.
README, roadmap, ledger and component instructions now state these gaps.
The v0.3.0 tag stays at a85cbd4; main stays at the v0.2.0 baseline.
Full SDP4 is not implemented; this checkpoint does not create a new release.

## 2026-11-20 — epoch component regression integration

Added the epoch builder to npm build and pixel reproducibility checks, appended
the standalone suite to the sequential runner, and retained its report plus
failure packets in CI artifacts. The runtime image, existing tests, thresholds
and interpreter are unchanged. Full twelve-suite acceptance is pending this
candidate run; a fresh independent review has been requested.

## 2026-11-20 — independent epoch review fixes

The fresh reviewer found no further arithmetic defect in the accepted domain,
but reproduced two important contract/test issues. TLE 28129's fractional epoch
is 49309461.504 milliseconds: nearest millisecond is 49309462, not 49309461.
A new assertion failed before the fix; the trace is archived in logs/2026-11-20/.
The test now subtracts the epoch origin before combining the Julian-day halves
and reports quantization in small millisecond units. The unchanged PNG passes
all 256 cases with the corrected epoch, retaining the 5e-8 tolerance.

Ruling: retain standard npiet numeric input and explicitly require signed-32-bit
integer tokens, consistent with the prior components. Arbitrary text validation
is not implemented: npiet accepts 0bad as 0 and 1.5 as 1, and oversized tokens
can wrap (4294967296 and -4294967296 become 0). Four actual interpreter probes
now preserve this behavior separately from numerical cases. Cost: callers must
supply canonical int32 tokens; status 1 is not a strict lexical validation result.
No interpreter or runtime PNG was changed. Standalone suite and probes pass;
full regression acceptance of these fixes is still pending.

## 2026-11-20 — epoch foundation accepted

Reviewed source f37d138dadb47b27223405967a1eb0d78481d202 passed CI run
44834509587: all twelve sequential suites, including original 574-case checks
and 636 full near-Earth cases, plus identical rebuilds of all ten PNGs. The
downloaded epoch report exactly matches the local report and current PNG hash.
All twelve manifest exit codes are zero. Permanent logs are in
logs/runs/2026-11-20T23-08-44-376Z/ and logs/2026-11-20/epoch-ci-validation.log.
The standalone J2000 example was executed from its saved file and returned
0 489496120 218238244 145496891 624026290 235528008.

This completes the epoch/time foundation plan, not full deep-space propagation.
Next dependency: dscom lunar/solar orientation and common coefficients, then
periodic corrections and resonance initialization/integration. All runtime
orbital math remains in the executable PNG; the prior v0.3.0 tag is retained.

## 2026-11-20 — lunar orientation implementation

Started the dscom orientation block as a separate image, preserving the epoch
component and all previous PNGs. Independent tests first failed on the missing
executable; archived in logs/2026-11-20/lunar-missing-image-red.trace.txt.gz.
During fixture inspection, corrected a provisional oracle origin from 18261.5
to the explicit difference JD2451544.5 - JD2433281.5 = 18263 before interpreter
validation. The former is dscom's internal offset, not the input epoch offset.

The image emits 24568 instructions in 1174x644 pixels; SHA-256
c1d59915e3b6c2b3a46cd2c1029380a8e2a6b85fcdfd869142e084c72a754f86.
Actual unmodified npiet passes 361 cases (353 valid, 8 invalid).
Maximum component error 6.165933641444354e-8 stays below the predeclared
5e-7 limit; unit-circle residual 3.736037501589351e-8 stays below 2e-6.
No tolerance, production shared module, or interpreter was changed. The oracle
exposes local variables in an in-memory copy of hash-verified vendor dscom.
Build/rebuild/test/CI integration is added; review and full acceptance pending.

Independent lunar review: no critical/important arithmetic or oracle defects.
CORDIC storage remains below int32 max, sqrt outputs fit the helper, and lunar
products fit int64. All ten prior PNGs compare byte-for-byte to bd015b8; all
eleven images rebuild identically. Final: minor (deferred): unit-circle residual
assertions lack the input packet/diagnostic file written for component errors;
there has been no such failure in the acceptance cases. Full CI pending.

## 2026-11-20 — lunar orientation acceptance

CI run 44837670212 for 9ba039e8c1606d95172a31b8cedcd3a264631def passed
all thirteen sequential suites and eleven executable-image rebuilds. The
downloaded lunar report exactly matches the locally tested report and PNG hash;
all thirteen manifest exit codes are zero. Evidence retained in
logs/runs/2026-11-20T23-34-05-986Z/ and logs/2026-11-20/lunar-ci-validation.log.
The saved J2000 example executed directly and returned
0 93423846 35664898 97857698 20588122 30315986 95293972.
The component plan is complete; dscom coefficients, periodic corrections and
resonance remain next. No full SDP4 or universal accuracy claim is made.

## 2026-11-20 — complete unit-circle failure diagnostics

The user rejected deferral of the lunar unit-circle diagnostic finding. Added a
test-only shared check that writes the same failure artifact collected by CI,
including input, expected/actual vectors, component errors, PNG hash, pair names
and index, residual, and the unchanged 2e-6 tolerance before throwing. Assertion
messages now include the epoch, pair and residual. No orbital emitter or PNG changed.

The new regression first failed on the absent diagnostic helper (archived red
trace), then passed with synthetic invalid unit-circle packets for each of three
pairs. It verifies exact artifact contents and assertion context, and verifies
that a valid packet creates no artifact. These synthetic packets test failure
reporting only; they are not orbital numerical acceptance. The original 361-case
lunar test also passed in actual unmodified npiet with unchanged measured errors.
Full fourteen-suite acceptance is pending. Earlier deferred review entries are
retained as history; this entry resolves the finding. AGENTS.md now records the
user's instruction to resolve findings instead of deferring them.

## 2026-12-11 — interrupted diagnostics acceptance reconciled

The previous CI status poll was rejected because automatic approval review hit
a service usage limit; it did not execute and was not a safety determination.
On resumption, CI run 44838967301 was confirmed successful for exact source
007bf7b32f4e1d5e8ebd28887cf9a921df1ab109. All fourteen manifest exit codes
are zero, including the dedicated forced-failure diagnostic tests. All eleven
executable PNGs rebuild identically. The downloaded lunar report equals the
committed report and matches the actual PNG hash. Logs are permanently retained
in logs/runs/2026-11-20T23-44-57-164Z/ and logs/2026-12-11/.
The earlier pending/deferred entries are historical; the finding is fully resolved.
No orbital code, tolerance or PNG changed during this reconciliation.

## 2026-12-11 — dscom coefficient implementation and namespace failure

Added independent comparisons for all 24 coefficients, both passes' common s/z
terms and lunar/solar phases. The missing-image red trace is archived under
logs/2026-12-12/ (execution UTC; client date December 11).
The first actual npiet run failed at input
36525 86399999 0 0 0 314159265 1000000: sl2 expected -0.3528466041398986,
actual -150875.9597304664. The full packet, all field errors, and initial PNG
hash 6d49357658f166e969fd7b54a5e995148df2d087f679c7d18e97903f2568776b
are archived in dscom-initial-numerical-failure.trace.txt.gz.

Root cause: epochAngles and the new dscom storage wrapper each allocated limbs
starting with wide_0; duplicate stack-register names pointed reads to the earlier
epoch limbs. The six earliest solar z registers were affected; lunar terms were
correct. Added an optional prefix to wideRegisters, preserving its original
default and using dscom_wide for the new wrapper. The existing failing case
remains in acceptance tests. No threshold or interpreter change was made.

Ruling: extend the shared storage helper with an optional prefix despite the
initial plan to avoid shared-emitter edits, because safe composition requires
unique limb names. Cost if wrong: prior generated images could drift; identical
rebuilds and all prior suites are required before acceptance.

Independent dscom review found no further production formula, scale or range
defects. It requested low-mean-motion/high-eccentricity precision coverage: added
32 seeded non-axis cases at motion 1000000, including eccentricity 98990644,
98999999, 99000000 and 97000001. Every finding is being addressed, not deferred.
All twelve executable images rebuild identically after the optional helper-prefix
change; 20 prior PNG/vendor files compare byte-for-byte to a3cc334.

The expanded actual-npiet comparison passed all 320 cases (292 valid,
28 invalid), including all 32 review-requested precision cases and
22 reference TLE epochs. Maximum coefficient error
0.000001029443863487245 remains below the original 2e-6 limit.
All 64 outputs satisfy their predeclared group tolerances. The final PNG hash is
838bfc0133b68469e02309414faf5f327f0e6d7ed029eb538664efac3df86ea9.
Standalone output is retained in logs/2026-12-12/dscom-final-local.log; the full
report includes exact inputs, all expected/actual values and per-field errors.
No findings remain deferred; full fifteen-suite CI acceptance is pending.

## 2026-12-11 — dscom coefficient acceptance

CI 48921922368 for exact source 894a1cad141c97984133fb8ef6cbfda0a4793836
passed all fifteen suites and twelve identical executable-image rebuilds. The
downloaded dscom report exactly matches the local 320-case report and PNG hash.
All fifteen manifest exit codes are zero. Evidence is permanently retained under
logs/runs/2026-12-12T02-54-28-192Z/ and logs/2026-12-12/dscom-ci-validation.log.
The saved J2000 example was executed directly and its 65 integers match the
reference-tested result; expected output is saved in examples/dscom-j2000.expected.txt.

This completes the bounded dscom coefficient milestone. No findings are deferred.
The optional wide-register prefix preserved all prior executable bytes; the
initial corruption and review-requested precision tests remain recorded. Full
SDP4 requires periodic corrections and resonance initialization/integration next.

## 2026-12-12 — dpper periodic corrections

The first 206 valid and 52 invalid cases passed on image 75dadab6. The archived
pre-wrap report is specific to that build. Review called for cancellation and
longitude-wrap probes. On input 0 43200000 10000000 20000000 30000000 40000000
43750000 0 11000000 0 0 0 628310358, raw perigee was -0.30227711 rad versus
-6.5854617099979125. Truncating pl+pgh before longitude reduction selected
the wrong revolution. Keeping ten decimal places through reduction gave
-6.58546241. Both adjacent inputs were verified directly and all three retained.
Two near-cancellation examples now exercise the node resolution guard.
The first local rebuild comparison used the old PNG as its starting snapshot
while assembling the corrected source. Only comparisons starting with the new
PNG count toward reproducibility. Missing-image, original report and wrap
diagnostics are preserved under logs/2026-12-12/. Full acceptance pending.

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

On the old-versus-corrected image comparison, Node 24.16.0 threw RangeError
(Array buffer allocation failed) while reporting the large unequal buffers.
The rebuild checker now asserts Buffer.equals on the same dimensions and
inflated bytes. A one-byte in-memory corruption probe reported Pixel drift in
sgp4/dpper.png and exited 1. The clean local rebuild then passed. The diagnostic
probe and clean rebuild log are archived in logs/2026-12-12/.

## 2026-12-12 — dsinit cutoff precision investigation

Independent tests reached the expected missing-image failure before assembly.
The first image 15fbab1f5a3f39ca03ff243a2a295b6d2565376661e83cee794bf4a08b213f92
passed 167 valid and 44 invalid inputs. Review found a sensitive combination
of low mean motion, high eccentricity and near-cutoff inclination. For input

    0 43200000 99000000 479400730 5235988 352131572 1000000 50000000 123456 -654321 456789

npiet returned dnodt −0.00080210048119 against −0.0008021005567031615.
The error exceeded the original 3e-11 limit. The same issue affected domdt
and the opposite cutoff. Q8 orientation truncation and the rounded beta
were amplified by dividing by sin(i). The second review input was

    0 43200000 99000000 452311400 308923277 590490489 1000000 50000000 123456 -654321 456789

The dsinit emitter now computes the node contribution with Q9 trig and beta,
using the a-vector dot products for z21+z23. The first input now returns
−0.00080210054715. Added both reproducers, 32 mixed cutoff cases, exact
zero checks outside the active band and three phase-seam cases. No numerical
limit changed. Initial results and the failing packet are archived under
logs/2026-12-13/ using the UTC archive date. The earlier dscom image is intact.

The expanded npiet suite passed 204 valid and 44 invalid inputs at hash
ac8c1bf17a36de98d4d04c0fcc8fb21e56eb65579726fa569df1ad8c0ef8f9b6.
The maximum secular-rate error was 1.3863924765156188e-11. All 14 executable
images rebuilt identically. Full regression evidence follows separately.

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

## 2026-12-13 — dspace integration and phase seam

The bounded image restarts from epoch and encodes four 720-minute integration
stages. The independent suite reached the expected missing-image failure before
assembly. The first PNG had SHA-256
63a5d8ad5a4456d3a8711821da5888d4aa8ddc619d7091638aa540f8413aaa29.
Review identified an initial longitude seam and the interpreter reproduced it.

    0 43200000 1000000 20000000 30000000 40000000 43750000 429496120 0 0 0 0

The first PNG returned xli 0 and mm 4.2949612 instead of 6.283185294356528
and 10.578146507179586. The Q8 GST truncation happened before xlamo reduction.
The revised emitter reads the existing epoch microsecond register and retains
Q11 precision through both the initial phase and sidereal-time reductions.
Direct npiet execution now gives 6.28318529 and 10.57814650. Original probes
are archived in logs/2026-12-13/. The test retains raw angles, includes both
resonance families at phase seams and adjacent resonance classification inputs,
and counts TLE records separately from their three evaluation times. The
comparison limits are unchanged.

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

## 2026-12-13 | Integrated deep-space image and signed drag overflow

Before assembly the independent test reached ENOENT for sgp4/deep.png.
The first image (ca94c73e15b0709d40862a298b2e63bcfb53026e1c492b2e2fe00188e603b593)
failed on the negative B* and negative time case in examples/deep-half-day.txt.
The position missed by 978644.38 m. The signed-drag-overflow archive in
logs/2026-12-13/ contains the exact reference and npiet vectors.

A checked replay of emitted operations exposed a second example at instruction
56149. The dragM product reached 4928448264751702633110, beyond signed int64.

    0 0 46400000 0 0 0 278000000 0 20000000 172800

Vallado gave approximately -8033195 -10999057 -1441 5027816 -832638 -98.
The original PNG returned -10508354 -10340967 -1360 4344912 -1623748 -201.
Reducing cc1*t to Q10 before multiplication protects the mean and node terms.
The corrected image also uses the inverse cubic drag factor for motion and
keeps the 42 km atmosphere constant at higher precision through division.
Its hash is be856f8e9c531752f83635b3800f60d487d3e038e08fcbad47567fc4a4cc65ce.
Direct npiet output was -8033205 -10999055 -1440 5027812 -832639 -98.
The half-day reproducer now matches examples/deep-half-day.expected.txt.
Both geometries have regression cases with opposite B* signs, zero B* and
both time directions. The original 100 m and 100 mm/s norm limits stand.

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

## 2026-12-13 | Unified SGP4 method boundary

The independent fixture preparation reached ENOENT before assembly. The
first PNG (43dbef5be1adecb8c8a06081a137864cc68078b7cb802ee9d3a3d972258f3835)
ran both paths. The standalone 6.5 rev/day floor and 0.0278 rad/min ceiling
would leave a gap around 225 minutes. The unified image uses recovered period
instead, with separate post-selection guards.

An emitted-instruction replay of 1800 adjacent motions found no disagreement.
Expanding to 12000 inputs found 16 incorrect Q8 decisions. See the archived
unified-initial-selector trace. For example, this input requires deep space.

    0 43200000 640277097 0 60566 210000 790000 2400000 86400 100000

The first npiet result was 0 1 -7175540 9848025 1241950 -4619842 -3345074 -166005.
The obsolete local campaign was stopped after reproducing the wrong branch.
The corrected selector evaluates the WGS-72 gravity correction with Q12
geometry and a Q15 final correction. It compares by cross multiplication
and halves the shape numerator before division to protect e=0.8 at i=0.
All 16 failing inputs and the high-eccentricity endpoint are PNG regressions.
The repeated 12000-case replay had zero mismatches. These diagnostic checks
execute emitted stack operations, separate from the npiet acceptance tests.

While compacting the instruction map, the build treated the map array as
a function. Calling the array's map method fixed the TypeError. A fresh
assembly produced 218982ad8e4e3ec5f393bd0e8316bda2139ed848c66115d2e8fe546fbfc707fd.
Direct npiet now gives 0 2 -7175530 9847959 1242529 -4619841 -3345073 -166073.
Increasing the third token by one selects method 1 as Vallado requires.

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

## 2026-12-13 | Native TLE reader and independent validation

The new sgp4/tle.png reads two 69-column records and signed elapsed seconds.
The initial comparison suite reached ENOENT before assembly. npiet uses
getchar for in(char), takes the byte modulo 255 and leaves the stack unchanged
at EOF. Each character has a zero sentinel. A short pointer detour consumes
the LF of a CRLF pair. LF-only input takes the straight path. Both line ends
must resolve to LF. Numeric time retains the unified integer input convention.

The vendored TLE parser compares the first line ID to itself and does not
enforce checksums. The image independently checks both IDs and both sums.
The reference also parses a blank exponent as NaN. The test spells blank
compact fields as explicit zero only for the reference. Raw PNG inputs are
kept in the report.

The verification file has five stale checksum digits. For 33333 both lines
require correction (4 to 2 and 8 to 0), for 33334 line 1 (9 to 6), and for
33335 both lines (0 to 3 and 1 to 7). All original pairs are rejection cases.
Only 33335 contributes published states to the bounded unified campaign.
Its 73 numerical comparisons use labeled checksum repairs with unchanged
orbital fields. The original vendor files remain intact.

The first assembled image has SHA-256
3f6c45ae480b0a79a9fa39c8302483f96962d12b263ba6bfbd67c86bd5416ac1.
Both raw examples reproduced the corresponding unified numeric outputs
under unmodified npiet. A checked replay of emitted operations also passed
the 439 valid and 86 invalid packets before the full CI campaign.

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

## 2026-12-13 | Reference investigations pending independent verification

[Evidence and offline probes](investigations/README.md) pin the unchanged
aholinch/sgp4 reference at 552cb1489a52c3023ae70cb6c7e239e84c5950fe.
Five of 66 data lines fail the standard checksum. The first diagnostic
draft paired 33334 with row 69 by hand. Comparing line 1 columns 8-68
instead located the matching source candidate at row 65 (26975).
The earlier records 28872, 26975 and 28626 share all six stored checksum
digits with the three error-test records. Fixture intent remains uncertain.

The unmodified JavaScript parser reported null parse errors for three
checksum-valid ID mismatches. A diagnostic in memory that changed only
the second lookup to line 2 reached an unqualified parseErrors reference
and threw ReferenceError. This exception belongs to the variant alone.
Both controls and all seven other probes reproduced the saved outputs
in unmodified npiet with a read-only mount. No vendor or runtime files changed.

## 2026-12-13 | Independent review of reference findings #2 and #3

[Claude's review](independent-review/README.md) used freshly downloaded
upstream files and separate scripts.

- #2, checksums: partially confirmed. The five mismatches are real. They are
  digits left over from records 28872, 26975 and 28626, which were copied and
  altered as SGP4 error tests. Other checksum conventions were tested and
  excluded. CelesTrak's current datalib copy has a sixth, at row 112.
- #3, catalog IDs: confirmed. All 1,054 mismatched pairs in the dataset were
  accepted without a report in every pinned revision since 2018.
- Correction to the entry above: the ReferenceError does not belong to the
  variant alone. Unmodified sgp4.js throws it for any line under 68 characters.

sgp4/tle.png (3f6c45ae480b0a79a9fa39c8302483f96962d12b263ba6bfbd67c86bd5416ac1)
passed 15 fresh probes. No runtime, vendor or prior investigation file changed,
and no upstream issue was submitted.

Follow-up, same day: finding #3 was submitted upstream with the owner's
approval as https://github.com/aholinch/sgp4/issues/10. Finding #2 was not submitted.

## 2026-12-13 — UTC and the observer longitude collision

The first station build b869bf9eb6e3b4fa42e657338dc517c4fbfae3728e58fa0790697fd89d551620
gave 193787 mdeg azimuth for 08195 at 2006-06-24T19:58:18.143Z.
The independent result was 294224.373 mdeg. The station was at +90°,
−180°, −500 m with a 10000000 kHz carrier. TEME position differed by
only 4.222 m or less. The [compressed diagnostic](../logs/2026-12-13/station-longitude.trace.txt.gz)
retains the complete CRLF packet, state, look angles and returned integers.

The low-inclination periodic calculation assigned its temporary longitude
even when the high-inclination result was selected. That name also held
the observer longitude. Giving all four site inputs distinct names fixed
the collision. Checked replay returned 294224 mdeg on the same packet
(case index 17 in station-test.mjs). The checked arithmetic run covered
493 accepted and 47 rejected inputs. Four more nearby invalid dates were
added to isolate month-length validation from elapsed-time rejection.

## 2026-12-13 — Station verification complete

[CI for 6dd6c0f](https://github.com/Hermestheog/skyforge-piet/actions/runs/49132434399) reproduced all 19 build targets and
passed [22 sequential suites](../logs/runs/2026-12-13T16-12-39-779Z/manifest.json).
The original 574 equivalence cases retained byte-identical stdout.
All 20 pre-existing PNGs and seven vendor files matched 272d031 byte for byte.
The station run passed 493 valid and 51 invalid inputs. The local offline
npiet run used the first 47 rejection cases. All 493 local solutions matched
CI and the checked stack replay exactly. CI also rejected all four added
calendar-only cases. The longitude regression returned 294224 mdeg in
unmodified npiet. All 421 earlier published TEME outputs were retained.
See [errors and limits](../sgp4/STATION.md#results-for-6dd6c0f) and the
[complete report](../sgp4/station-test-results.json).

## 2026-12-13 — Review sync and native pass loops

Fast-forwarded to merge 9121023. Both the independent review and the
station verification entry survived. [Merge CI](https://github.com/Hermestheog/skyforge-piet/actions/runs/49138265742)
passed. Reproduced the two original offline investigations, linked the
independent verdicts in their indexes and added the two sets of executable
probes to the sequential test runner. The station test and the new pass
test now import one reference-only module. All 493 existing reference
states and views were reproduced within 0.00001 in their recorded units,
and the same 51 packets were rejected by the saved station suite.

The first loop build reported deep_start 404420 in the build summary.
That inherited straight-line offset missed the near-Earth repeat pointer
and its 704 exit instructions. Corrected the index to 405125, included
the exit rows in the count and added a build assertion comparing every
mapped instruction index, operation and label with the assembly.
The PNG hash remained 333ea81f4b9e2ce7302d67d8f6a32eb071e73a7d34e5a361026b4a3b41e474d9.
No incorrect pixel or execution result was observed from this metadata error.

The first smoke packets appended 120, 60 and 0 on separate lines to
each station example. Both returned flags 3, offsets 0 and 120000 ms
and 31 evaluations. The near-Earth peak was at the start and the deep
peak at the end. The longer examples now cover both crossings. Checked
stack replay passed 16 valid searches and 13 malformed or out-of-domain
packets. Local rebuild reproduced all 20 targets. All 21 prior PNGs
and seven vendor files matched the merge commit byte for byte.

Local offline npiet ran the first 24 pass packets and then the five
additional cases against the same PNG hash. All 29 packets matched the
checked stack output integer for integer. The original nine investigation
probes and independent 15 Piet probes passed. Both station input examples
and the original reference material were retained.

## 2026-12-13 — Pass prediction regression evidence

Both the [PR run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49141215242) and the
[push run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49141205687) passed at e67043f.
The [24-suite manifest](../logs/runs/2026-12-13T17-34-56-806Z/manifest.json)
records zero exit codes. The original 574 comparisons retained identical
stdout. The downloaded station and pass reports were byte-identical to
the local files. All 493 station solutions and 51 rejections were retained.
The [pass tests](../sgp4/PASS.md#verification-at-e67043f) found 11 passes,
five empty windows and 13 rejections. Maximum edge error was 227 ms.
Peak time differed by up to 109 ms near Earth and 435 ms in deep space.

## 2026-12-13 — Adaptive scans and multiple event rows

Started from 6e0c9a8. The first schedule assembly stopped with "Unknown
register base_floorMs" before writing a PNG. The saved frame renamed
only nonpersistent fields, while the restore loop still used the old
single-pass field list. Both now use the same list. Two-second smoke
packets (station examples with 2, 2, 0, 1 appended on individual lines)
each produced one row with flags 3 and a successful footer after 14
evaluations in unmodified npiet.

Schedule image 9ae43cce95095cccd697f3cec3100407eece3c944fde34ca1708a95e34c1b3f9
exposed two erroneous assumptions in the initial checked replay tests.

- [Deep-space fixture trace](../logs/2026-12-13/schedule-one-deep.trace.txt.gz).
  The 60000 s window above 60° for 08195 yielded only one pass in both
  the dense reference and the Piet replay. Orbital revolutions do not
  determine the number of visible passes. Retained that packet as the
  one-deep-pass regression. The new two-pass example uses 65° N at
  Greenwich longitude and a 15° mask over 86400 s.
- [Evaluation count trace](../logs/2026-12-13/schedule-count.trace.txt.gz).
  Equal 120 s steps reproduced the single-pass event exactly. The earlier
  program used 69 evaluations. The schedule used 71 because it sampled
  2040 and 2100 s after completing the event. The regression asserts all
  event values, 19 scan points and exactly two extra evaluations.

The checked replay compared 17 events in ten valid windows against the
pinned Vallado port and independent station reference. Twelve invalid
packets produced error footers. A separate fixed-grid control skipped the
90.292 s interval at 44° that the adaptive scan recovered. The reference
uses one-second sampling, 1 ms edge checks and 10 ms peak checks.
The suite keeps the original pass thresholds. The CI timeout was raised
from 60 to 90 minutes to accommodate two full-day windows and repeated
SGP4 evaluations on slower runners.

Local unmodified npiet independently executed the two example schedules
and the grazing case. All five events and three completion records
matched the checked replay. The pixel rebuild passed for 21 executable
targets. All 22 earlier PNGs and seven vendor files remained byte-identical
to 6e0c9a8.

## 2026-12-13 — Adaptive schedule verification

The [push](https://github.com/Hermestheog/skyforge-piet/actions/runs/49156885013) and
[PR](https://github.com/Hermestheog/skyforge-piet/actions/runs/49156895209) runs passed at b59eec7. The
[manifest](../logs/runs/2026-12-13T20-02-53-747Z/manifest.json)
contains 25 successful suites. All 574 original equivalence checks passed.
CI produced byte-identical unified, TLE, station and single-pass reports.
The [schedule evidence](../sgp4/schedule-test-results.json) matches all
22 replayed packets and the extra fixed-step control, including every
event and completion integer. The adaptive scan caught a 90.292 s pass
above 44° that four fixed-grid samples missed. All 17 events matched
the dense scan in count, order and clipping. Worst rise or set difference
was 232 ms. Maximum peak offsets were 239 ms near Earth and 3633 ms
in deep space. See [measured errors](../sgp4/SCHEDULE.md#results-at-b59eec7).

## 2026-12-13 — Solar model, shadow crossings and the grazing regression

Started at aae2a17. The [eclipse reference](../sgp4/eclipse-reference.mjs)
uses the Vallado SGP4 port and separately implements Algorithms 29 and 34
from CelesTrak revision 8605af60f2dd1ef40f10bae99d4a1255d8018d65. Its
Example 5-1 vector agrees with the published fixture to within 0.000001 km.
The published shadow fixture was in both cones, classified as umbra.
The initial orbital survey encountered SGP4 error 6 at +3105 s for 28872.
A regression now starts at +3000 s and checks the 120 s window for an
invalid completion line after the initial event, including a separate
Vallado error-6 assertion at the end.

The fixed-step PNG dc882c2620389ed3af13f9fca94b958f45408634afe39f5ac7457128ade2ac6e
passed the initial contact cases but missed both edges on
[synthetic 29238](../examples/eclipse-grazing.txt). The UTC start is
2006-01-08T00:50:00Z and both duration and maximum step are 600 s.
The checked replay and unmodified npiet returned one sunlit row with
footer 0 0 1 1 0 2 600000. Independent scan found penumbra entry
at 218497 ms and exit at 364397 ms. See the
[archived discrepancy](../logs/2026-12-13/eclipse-grazing.trace.txt.gz).
A change detector alone could not see a complete eclipse inside one step.

The corrected program limits the advance by cone or terminator clearance
using a 12 km/s budget and a 1 s minimum. It bisects state changes to
125 ms, then revisits the original upper sample to avoid dropping an
intervening penumbra. The test now includes a second narrow full eclipse
and a synchronous orbit at the equinox. These shifted epochs test geometry
and do not reconstruct historical observations.

At a grazing contact the original circular overlap oracle also produced
1.000000053631495 exposed fraction from cancellation near tangency.
Replaced the two inverse cosines with angles from a shared half-chord
and bounded the fraction to [0,1]. The PNG independently uses a straight
limb approximation. Neither contact classification nor limits changed.

The shared loop frame now supports eclipse, pass and schedule images.
All 22 targets reproduced their pixels. Compared with aae2a17, all
23 pre-existing PNGs and seven vendor files retained identical bytes.

Local unmodified npiet reproduced the corrected grazing contacts at
218518 ms and 364518 ms, 21 and 121 ms later than the reference.
Its footer was 0 0 1 3 0 495 600000. Checked stack replay passed 21
valid cases, 12 invalid or failed propagations and 30 shadow contacts.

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

## 2026-12-13 — Integrated optical windows

Based on 53bc09a. The [optical PNG](../sgp4/OPTICAL.md) tests elevation,
solar elevation and full sunlight at every scan, edge and peak sample.
The solar geometry and schedule hooks preserve prior instruction streams.
The pixel rebuild passed for 23 targets. All 24 previous PNGs and seven
vendor files matched the starting commit byte for byte.

A fixture survey stopped when Vallado returned SGP4 error 6 for 29141
at −86000 s from the millisecond epoch. The backward decay test now uses
the original 29141 pair at 2006-06-18T06:32:21.242Z, latitude 35.53°,
longitude −82.84°, 640 m, 437000 kHz, one second, one-second step bounds,
0° mask and −6° twilight. The independent test asserts error 6. Checked
Piet replay returned 0 1 0 0 0 0 0 as required. A separate forward decay
case covers 28872. These are failed propagations, distinct from valid
searches with no eligible windows.

The [near example](../examples/optical-near.txt) opened at the 5° mask
and closed in shadow. The [deep example](../examples/optical-deep.txt)
opened after shadow exit and closed at −6° morning twilight. Both ran
locally in unmodified npiet. The synthetic equinox fixture holds elevation
and darkness continuously eligible while Earth shadow splits the pass.
Checked replay matched 13 reference windows across 15 valid searches
and rejected 14 packets. All reported starts, peaks and ends met all
three reference conditions at the returned millisecond offsets.

Local npiet also returned both split windows exactly as replayed.
The first window ended at 240098 ms and the second began at 4187903 ms,
within 51 ms of the dense reference. The adjacent blocked samples each
carried the shadow bit alone.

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

### Resolved findings during assembly

- [Bearing trace](../logs/2026-12-14/moonlight-bearing-roll.trace.txt.gz),
  SHA-256 `81e24dbdb7c4ea51d1705c5662f5ef72d5ecd78438f94ea0c7f4bc90a7d98292`.
  The near input raised a signed 32-bit roll check at instruction 508139.
  Passing horizontal distance to the arithmetic selector multiplied the
  bearing to 31037686964024. Explicit comparison with zero now produces
  a Boolean and the regression returns 318842 millidegrees.
- [Clearance trace](../logs/2026-12-14/moonlight-clearance.trace.txt.gz),
  SHA-256 `0f6ba5cf79628089b40c784d64362c45e6bca7770e88ad90cb694614a1138803`.
  The Sydney nonresonant test returned no window instead of one. The
  scanner used clearance for a distance, overwriting the input angle.
  A separate moonClearance register restores the 51° crossing at 1162457 ms.
- [Illumination trace](../logs/2026-12-14/moonlight-lit-boundary.trace.txt.gz),
  SHA-256 `642a45cab65662250fe7b8162cccc48faab355dece8810d6b33d0d5e94bad97b`.
  The 747 per mille test returned 4453321 ms, 16 ms before eligibility.
  The double reference still measured 747.000014143 per mille. Keep
  the uncertain 20 units at scale 10⁸ on the excluded side. The new
  start is 4453555 ms. All returned samples meet the independent criteria.
- [Rebuild log](../logs/2026-12-14/moonlight-mid-edit-rebuild.trace.txt.gz).
  The first check started before the illumination edit and detected
  pixel drift in moonlight.png. Repeating with fixed sources reproduced
  every image including final SHA-256
  `6c7a5eaeb1c45a5c1a040b8af132fab3eb52833c6f6b7d647f0e2aa2d4e81389`.
  No numerical acceptance limits changed.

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
