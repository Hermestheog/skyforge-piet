# SkyForge Piet 1.0.0-rc.1 · independent audit

**Feature freeze · 2026-12-14.** This candidate is for independent review.
The annotated tag `v1.0.0-rc.1` identifies the audit commit. Its message
records the full commit ID. Use the peeled commit, not the tag object ID,
the moving development branch or a synthetic pull-request merge.

The last implementation change is [e526e32](https://github.com/Hermestheog/skyforge-piet/commit/e526e32a69bba2e354047d115931b09cf9059337).
The [evidence snapshot](https://github.com/Hermestheog/skyforge-piet/commit/ee7cc36b56f2143fc0ad73aeb3a56633e736e0bc)
is the candidate's parent. RC preparation changes documentation, the
checksum inventory and package version only. No merge or final release
is authorized. Keep this tag fixed. Record later corrections, accuracy
work and performance changes as separate reviewed commits with fresh
regressions and comparisons. Feature expansion is closed for 1.0.

## Reproduce in a fresh checkout

Use a POSIX shell and Docker. The build downloads a Node 22 Alpine base
and compilation packages. After that, run the checks offline. The
Dockerfile builds the vendored unmodified 64-bit npiet 1.3h with PNG
support. Record the actual image ID and runner details, because the base
image and package versions can change.

~~~sh
set -eu
git clone --branch v1.0.0-rc.1 --single-branch https://github.com/Hermestheog/skyforge-piet.git skyforge-piet-rc1
cd skyforge-piet-rc1
git rev-parse HEAD
git cat-file -p refs/tags/v1.0.0-rc.1
test "$(git rev-parse HEAD)" = "$(git rev-parse 'v1.0.0-rc.1^{commit}')"
git status --short
sha256sum -c docs/RC1-SHA256SUMS
docker build -t skyforge-piet:rc1 .
docker image inspect skyforge-piet:rc1 --format '{{.Id}}'
docker run --rm -i --network none -v "$PWD:/work:ro" skyforge-piet:rc1 -q -w -uu -cs 1 sgp4/moonlight.png < examples/moonlight-nonresonant.txt > ../rc1-window.txt
diff -u examples/moonlight-nonresonant.expected.txt ../rc1-window.txt
docker run --rm --network none -v "$PWD:/work" --entrypoint node skyforge-piet:rc1 scripts/rebuild-check.mjs
docker run --rm --network none -v "$PWD:/work" --entrypoint npm skyforge-piet:rc1 test
docker run --rm --network none -v "$PWD:/work" --entrypoint node skyforge-piet:rc1 sgp4/selector-audit.mjs
git status --short
~~~

Check [SHA-256 sums](RC1-SHA256SUMS) **before** generating anything.
They cover canonical Git bytes for every tracked file except the sum file
itself. Preserve binary data, CRLF fixtures, the original palette and codel
sizes. A reformatted image can change the program. The rebuild compares
decoded pixel data for 26 generated images. Two additional original
images under [baseline](../baseline) are fixed comparison inputs. Compare
any byte drift against the original checkout. PNG compression can vary
even with identical pixels. Tests regenerate reports and create a new
timestamped log directory. Retain it outside the clean audit copy and
investigate differences. Run the 30 suites sequentially. Allow two hours
or more depending on the host. The extra 12,000 selector decisions are
instruction replays counted separately from direct PNG execution.

## Frozen capability inventory

The PNGs run the calculations with integer stack operations, scaled
fixed-point quantities, bounded iterations and Piet control flow. JavaScript
assembles the programs and supplies test oracles. Production execution
needs only the chosen PNG, stdin and the interpreter. Each linked contract
gives scales, fields and example inputs. Names below omit the PNG suffix.

| Programs | Function and scope |
|---|---|
| [skyforge-orbit and zoom](../CIRCULAR.md) | Executable Earth artwork. Circular speed from geocentric radius 6378–100000 km, rounded down in m/s. The baseline pair preserves the original calculation. |
| [tracking](TRACKING.md) | Elliptical two-body propagation, inertial states, Earth rotation, spherical station look angles, horizon flag, range, range rate and Doppler. No perturbation model. |
| [epoch](../sgp4/README.md), [secular](../sgp4/PROPAGATION.md) | WGS-72 mean-motion recovery, generalized Kepler solution, periodic corrections and zero-drag near-Earth propagation. |
| [atmosphere](../sgp4/ATMOSPHERE.md), [drag](../sgp4/DRAG.md), [drag-ecc](../sgp4/DRAG-ECCENTRICITY.md), [full](../sgp4/FULL.md) | Low-perigee atmospheric regimes, drag coefficients and eccentricity terms, integrated near-Earth signed B* propagation. |
| [deep-time](../sgp4/DEEP-TIME.md), [lunar](../sgp4/LUNAR.md), [dscom](../sgp4/DSCOM.md) | Epoch angles, lunar orientation and common solar/lunar coefficients. The lunar orientation kernel serves deep-space perturbations. |
| [dpper](../sgp4/DPPER.md), [dsinit](../sgp4/DSINIT.md), [dspace](../sgp4/DSPACE.md), [deep](../sgp4/DEEP.md) | Periodic and secular corrections, resonance initialization, signed stepping and integrated nonresonant, synchronous and half-day propagation. |
| [unified](../sgp4/UNIFIED.md), [tle](../sgp4/TLE.md) | Automatic SGP4 branch selection on recovered period, numeric input or two fixed-width lines, catalog matching, checksums, epoch and B* decoding, TEME states. |
| [station](../sgp4/STATION.md) | UTC calendar conversion, WGS-84 site, sidereal rotation, topocentric direction, range, range rate, line-of-sight Doppler and visibility. |
| [pass](../sgp4/PASS.md), [schedule](../sgp4/SCHEDULE.md) | First pass or adaptive multiple passes, elevation mask, edge and peak refinement, clipped intervals and counters. |
| [eclipse](../sgp4/ECLIPSE.md), [optical](../sgp4/OPTICAL.md) | Solar direction, observer Sun altitude, shadow state and contacts, illuminated fraction and full-sun windows with twilight and elevation filters. |
| [magnitude](../sgp4/MAGNITUDE.md) | Diffuse-sphere phase, distance, site extinction, limiting magnitude and brightest eligible instant. |
| [moon](../sgp4/MOONLIGHT.md), [moonlight](../sgp4/MOONLIGHT.md) | Geocentric Moon position, topocentric azimuth and elevation, illuminated fraction, angular separation and configurable Moon avoidance in the brightness search. |

## Scientific and engineering limits

- **Input and numerics.** Supply canonical signed 32-bit integer tokens for
  numeric fields. npiet can wrap oversized numbers, accept numeric prefixes
  and ignore extra tokens. Its roll temporary is narrower than its 64-bit
  arithmetic. Check intermediate ranges and rounding near singularities.
  Preserve both 69-character TLE lines and line endings. The numeric and
  Alpha-5 catalog fields must agree byte for byte. Modulo-ten checksums
  cannot establish provenance. Epoch years pivot at 57 and fractions round
  to milliseconds. Mean elements, B* and observation times have finite precision.
- **SGP4.** The unified branch uses a recovered period below 225 minutes
  for near Earth (±24 h, eccentricity ≤0.25, inclination ≤170°). At or above
  the threshold, deep space allows ±48 h, eccentricity ≤0.8, absolute B*
  ≤0.02 and initial perigee ≥200 km. Standalone kernels have their own
  cutoffs. Encodable states can still fail numerical, propagated-element
  or Earth-radius guards. TEME position and velocity are in metres and
  mm/s. Agreement with Vallado on encoded inputs cannot measure the age
  or physical accuracy of an individual TLE.
- **Time and site.** UTC days have 86400 seconds, with no leap-second
  labels, zone offsets or precision Earth-orientation corrections. UTC
  approximates UT1. Station angles are geometric. Terrain, refraction,
  clock and radio propagation effects are outside the model. Follow each
  program's undefined-azimuth and status conventions.
- **Search.** Full windows must remain in the propagation domain. Searches
  span at most a day. Adaptive schedules allow at most 1440 maximum steps
  and 8640 minimum steps by duration. Events or gaps shorter than sampling
  can disappear. Flat or multiple peaks can defeat local refinement.
  Check completion footers where defined. Discard aborted or truncated
  streams. A completed empty search differs from an invalid packet.
- **Light.** Solar searches end by 2050-12-31. Spherical shadow geometry
  and approximate penumbra fractions omit atmospheric effects. Optical
  selection excludes penumbra. Synthetic full-phase calibrations, a
  Lambertian sphere and fixed extinction omit attitude, glints, weather,
  terrain and actual instrument response. Moon avoidance uses thresholds
  on center separation, elevation and illuminated fraction, with a
  conservative 0.0002 per mille illumination margin. It does not predict
  sky brightness, scattered light, lunar eclipses or guaranteed detection.
- **Lunar accuracy.** The truncated series uses UTC in place of TDB.
  Comparisons approximate ICRF as J2000 and precess to mean-of-date.
  Tracking neglects small differences from TEME. DE441 checks lunar
  position only. They do not validate satellite states, illumination,
  photometry or physical event times.

## Evidence and review priorities

Start with the [30-suite manifest](../logs/runs/2026-12-14T16-17-46-663Z/manifest.json),
[development log](DEVELOPMENT-LOG.md), [work ledger](WORK-LEDGER.md),
[vendored oracle provenance](../vendor/sgp4-reference/provenance.json)
and [examples](../examples). The [prior run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49332255024)
tested the frozen implementation. The audit tag identifies the RC.
Historical documents refer to their own milestones. All maxima below
describe finite samples.

| Evidence | What to verify independently |
|---|---|
| [Equivalence](../equivalence-results.json), [layout](../layout-verification.json), [tracking](../tracking/test-results.json) | 574 original/redesigned stdout comparisons, executable artwork coverage and independent two-body checks. |
| [Unified](../sgp4/unified-test-results.json), [selector](../sgp4/selector-audit-results.json) | 503 accepted states and 47 rejects. Inspect recovered-motion boundaries, resonance changes, small eccentricity and negative times. Near-Earth limits apply per component, deep-space limits to vector norms. |
| [Station](../sgp4/station-test-results.json), [schedule](../sgp4/schedule-test-results.json), [eclipse](../sgp4/eclipse-test-results.json) | Check epoch rollover, Doppler sign, grazing passes, clipped windows, missed crossings and shadow contacts against finer independently chosen grids. |
| [Optical](../sgp4/optical-test-results.json), [brightness](../sgp4/magnitude-test-results.json), [Moon windows](../sgp4/moonlight-test-results.json) | Recheck reason codes and eligibility on both sides of edges. Nine Moon-aware windows had a maximum 218 ms edge difference against the same approximation in floating point. |
| [Moon vectors](../sgp4/moon-test-results.json), [grid](../sgp4/horizons-moon.txt.gz), [peaks](../sgp4/horizons-peaks.txt.gz) | Requery the stored Horizons URLs, verify epochs and axes independently. Maximum angular differences were 0.300° across 928 dates and 0.1444° at seven distinct peak epochs. |

[Issues #2 and #3](investigations/README.md) were still open with pending
labels when frozen. The [prior independent review](independent-review/README.md)
found five stale checksum digits in deliberately edited error cases and
confirmed a catalog comparison defect in the upstream JavaScript reader.
Preserve original data. Use the dedicated parser tests for malformed inputs.
The earlier review covered those findings only.

For each audit finding record the full candidate SHA, environment, exact
stdin bytes, PNG digest, expected and actual outputs, error metric, tolerance,
reproduction command, suspected cause and severity. Separate model error,
fixed-point error, interpreter behavior and reference defects. Report
performance with cold-start time, scan/evaluation counts and peak memory.
Do not overwrite prior evidence or adjust thresholds to force agreement.
