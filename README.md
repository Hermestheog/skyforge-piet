# SkyForge Piet

**SkyForge Piet 1.0.0-rc.1 · Feature freeze, 2026-12-14**

[Independent audit guide](docs/RC1-AUDIT.md) · [SHA-256 inventory](docs/RC1-SHA256SUMS) · [Development history](docs/DEVELOPMENT-LOG.md)

Use the annotated tag `v1.0.0-rc.1` for review. The candidate includes all
programs below. Independent verification precedes a final release.
[PR #1](https://github.com/Hermestheog/skyforge-piet/pull/1) remains open.

**[Moon-aware observing windows](sgp4/MOONLIGHT.md)** run in [moonlight.png](sgp4/moonlight.png).
Choose a lunar illumination threshold and minimum angular separation.
[moon.png](sgp4/moon.png) also reports the Moon's geocentric position independently.
Both use the same Piet routine checked against NASA JPL Horizons DE441.

~~~sh
npiet -q -w -uu -cs 1 sgp4/moonlight.png < examples/moonlight-nonresonant.txt
~~~

**[Brightness prediction](sgp4/MAGNITUDE.md)** runs in [magnitude.png](sgp4/magnitude.png).
Set a reference magnitude, atmospheric extinction and a limiting magnitude.
Piet finds qualifying windows and the brightest instant in each one.
The example uses a synthetic calibration.

~~~sh
npiet -q -w -uu -cs 1 sgp4/magnitude.png < examples/magnitude-near.txt
~~~

**[Optical pass prediction](sgp4/OPTICAL.md)** runs in [optical.png](sgp4/optical.png).
One Piet execution finds the intervals when a satellite clears your mask,
is fully sunlit and the Sun is below your twilight limit. It reports
the best elevation in each window and what limited each edge.

~~~sh
npiet -q -w -uu -cs 1 sgp4/optical.png < examples/optical-near.txt
npiet -q -w -uu -cs 1 sgp4/optical.png < examples/optical-split.txt
~~~

**[Solar illumination and eclipse prediction](sgp4/ECLIPSE.md)** run in
[eclipse.png](sgp4/eclipse.png). Request one instant or a UTC window.
Piet computes a Sun vector, classifies full sunlight, penumbra and umbra,
estimates the exposed solar disc and reports station angles at contacts.

~~~sh
npiet -q -w -uu -cs 1 sgp4/eclipse.png < examples/eclipse-instant.txt
npiet -q -w -uu -cs 1 sgp4/eclipse.png < examples/eclipse-deep.txt
~~~

**[Adaptive pass schedules](sgp4/SCHEDULE.md)** run in [schedule.png](sgp4/schedule.png).
One invocation searches the requested UTC window, prints each detected
pass in time order and ends with a status and sample counts. Set minimum
and maximum steps to control sampling near the elevation mask.

~~~sh
npiet -q -w -uu -cs 1 sgp4/schedule.png < examples/schedule-near.txt
npiet -q -w -uu -cs 1 sgp4/schedule.png < examples/schedule-deep.txt
~~~

**[Native pass prediction](sgp4/PASS.md)** runs in [pass.png](sgp4/pass.png).
Give it the station packet plus duration, sampling interval and elevation
mask. The image finds the first sampled pass and reports rise, peak, set,
azimuths, peak elevation, range and Doppler. Boundary flags identify
clipped passes. Short passes can fall between samples.

~~~sh
npiet -q -w -uu -cs 1 sgp4/pass.png < examples/pass-near.txt
npiet -q -w -uu -cs 1 sgp4/pass.png < examples/pass-deep.txt
~~~

**[UTC station tracking](sgp4/STATION.md)** runs in [station.png](sgp4/station.png).
Feed it a raw TLE, UTC timestamp, WGS-84 station coordinates and carrier
frequency. Piet selects the SGP4 method and returns a TEME state, azimuth,
elevation, range, range rate, Doppler shift and geometric visibility.

~~~sh
npiet -q -w -uu -cs 1 sgp4/station.png < examples/station-near.txt
npiet -q -w -uu -cs 1 sgp4/station.png < examples/station-deep.txt
~~~

**[Native TLE input](sgp4/TLE.md)** is available in [tle.png](sgp4/tle.png).
Give the image two 69-character TLE lines followed by elapsed seconds.
It validates both checksums, decodes the epoch and elements, and runs
the unified SGP4 calculation. Try the [near-Earth](examples/tle-near.txt)
or [deep-space](examples/tle-deep.txt) input directly in npiet.
All [525 TLE cases](sgp4/tle-test-results.json) passed.
[CI](https://github.com/Hermestheog/skyforge-piet/actions/runs/49125879000)
verified all 21 suites and reproduced all 18 images.

**[Unified SGP4](sgp4/UNIFIED.md)** uses [one executable PNG](sgp4/unified.png)
to choose near-Earth or deep-space propagation from the recovered period.
Feed it epoch and scaled TLE elements, elapsed seconds and signed B*.
It returns a method code and TEME position and velocity. See the
[near-Earth](examples/unified-near.txt) and [deep-space](examples/unified-deep.txt)
examples and [branch limits](sgp4/UNIFIED.md#interface).
All [550 unified checks](sgp4/unified-test-results.json) pass, including
421 published state vectors. [CI](https://github.com/Hermestheog/skyforge-piet/actions/runs/49123329610)
passed all 20 suites and reproduced all 17 images.

The branch also includes a verified [deep-space epoch kernel](sgp4/DEEP-TIME.md).
Its standalone 256-case suite passes and is now included in `npm test` and CI.
The new [lunar-orientation kernel](sgp4/LUNAR.md) adds 361 passing cases.
The [dscom coefficient kernel](sgp4/DSCOM.md) computes all 24 lunar/solar periodic
coefficients and the common s/z terms; all 320 independent comparison/error cases pass.
[Periodic corrections](sgp4/DPPER.md) apply both direct and Lyddane formulas
to a supplied mean state. [Deep-space initialization](sgp4/DSINIT.md) computes
secular rates and seeds synchronous and half-day resonance with 248 passing cases.
[Deep-space integration](sgp4/DSPACE.md) advances mean elements up to 48 hours
either side of epoch. All 250 component tests pass.
The [integrated deep-space propagator](sgp4/DEEP.md) now computes position
and velocity from ten input integers in one executable image. All 467 cases
pass, including 317 published vectors. The earlier standalone images remain available.
See the [work ledger](docs/WORK-LEDGER.md) for evidence and remaining work.

**Satellite tracking computed by executable images.** The PNG files are Piet
programs: an unmodified interpreter reads their colors, traverses their blocks,
and performs the mathematics on its stack.

![Executable circular-orbit program: Earth and a satellite](skyforge-orbit.png)

The image above computes circular-orbit speed. Every colored block is visited;
the calculation is distributed through the Earth, ring, and satellite.

The larger [tracking engine PNG](tracking/tracking.png) computes:

**Orbital elements + elapsed time + station → ECI position/velocity → azimuth,
elevation, range, range rate, Doppler, and visibility.**

This is an elliptic **two-body** model with rotating spherical Earth.
The stable baseline is [v0.2.0](https://github.com/Hermestheog/skyforge-piet/releases/tag/v0.2.0).

**Bounded near-Earth SGP4 is implemented:** [full.png](sgp4/full.png) computes
TEME position and velocity with signed B*, variable atmosphere, normal/simplified
drag, higher-order time terms, and secular/periodic corrections, up to one day
forward or backward. All 636 cases pass in unmodified npiet, including 104 direct
published states with original B*. Runtime orbital mathematics stays in the PNG.
See [instructions, numerical limits and results](sgp4/FULL.md).

**Bounded deep-space SGP4** runs in [deep.png](sgp4/deep.png). It accepts
the epoch, six mean elements, signed B* and elapsed seconds. The image
recovers mean motion and advances nonresonant, synchronous and half-day
orbits up to 48 hours from epoch. It requires at least 200 km initial perigee.
See the [input bounds and runnable example](sgp4/DEEP.md).

The earlier [epoch](sgp4/README.md) and [B*=0](sgp4/PROPAGATION.md) programs
remain unchanged. See [UTC station tracking](sgp4/STATION.md) for SGP4.

## Run the PNGs

Build the included, unmodified npiet 1.3h with PNG support:

```sh
docker build -t skyforge-piet .
```

Linux/macOS, from the repository directory:

```sh
# Circular speed: radius 42164 km → 3074 m/s.
printf '42164\n' | docker run --rm -i --network none -v "$PWD:/work:ro" skyforge-piet -q -cs 1 skyforge-orbit.png

# Full tracking example: equatorial satellite directly above the station.
docker run --rm -i --network none -v "$PWD:/work:ro" skyforge-piet -q -cs 1 tracking/tracking.png < examples/equatorial-zenith.txt
```

PowerShell:

```powershell
$pietDir = (Get-Location).Path
Get-Content examples/equatorial-zenith.txt | docker run --rm -i --network none --mount "type=bind,source=$pietDir,target=/work,readonly" skyforge-piet -q -cs 1 tracking/tracking.png
```

With a suitable native **64-bit npiet** installation, the equivalent command is
`npiet -q -cs 1 tracking/tracking.png < examples/equatorial-zenith.txt`.
The original circular-speed image also supports 32-bit arithmetic.

The tracking example returns:

```
0 7000000 0 0 0 7546049 0 -1 90000 621863 0 0 1
```

Fields: status, ECI x/y/z (m), ECI vx/vy/vz (mm/s), azimuth/elevation (millidegrees),
range (m), range rate (mm/s), Doppler shift (Hz), visibility. `-1` azimuth means
undefined at zenith/nadir. The elevation value 90000 represents 90°.

## Tracking input

Provide twelve whitespace-separated decimal integers:

| Field | Unit / allowed range |
|---|---|
| Semimajor axis | km, 6478–50000 |
| Eccentricity | parts per million, 0–500000 |
| Inclination | millidegrees, 0–180000 |
| RAAN | millidegrees, 0–360000 |
| Argument of periapsis | millidegrees, 0–360000 |
| Mean anomaly at epoch | millidegrees, 0–360000 |
| Time since epoch | seconds, -86400–86400 |
| Earth rotation angle at epoch | millidegrees, 0–360000 |
| Station latitude | millidegrees, -90000–90000 |
| Station longitude | millidegrees, -180000–180000 |
| Station altitude | metres, 0–10000 |
| Carrier frequency | **kHz**, 0–10000000 (up to 10 GHz) |

Perigee must be at least 6478 km. Invalid bounds, missing input, or a token that
npiet cannot read as an integer produce `1` followed by twelve zeros. Inputs must fit signed 32-bit;
do not pass oversized integer strings to npiet's C input parser. Extra input
after the twelve fields is ignored.
The interpreter uses C integer parsing: a numeric prefix can be accepted before
trailing nonnumeric text, especially in the final field. Supply integer tokens.

Positive range rate means receding; positive Doppler means approaching. Latitude
and longitude are spherical/geocentric station coordinates in this model.

## What runs where

- **PNG:** all input handling, Kepler solving, square roots, trig, frame rotations,
  observer geometry, Doppler, and output execute as ordinary Piet instructions.
- **Assembler:** JavaScript emits colors and control flow. It never reads orbital
  inputs or evaluates an orbit. `tracking/program.pietasm` is its auditable listing.
- **Tests:** a separate floating-point implementation supplies expected results.
  It is not part of runtime execution and cannot supply answers to the PNG.

The tracking PNG contains approximately 89,000 emitted instructions, plus layout
routing and twelve real error branches. The original Earth artwork is preserved
as its own program, with its original test file unchanged. The tracker currently
uses a compact raster layout rather than that illustration.

See [numerics and interpreter constraints](docs/TRACKING.md), including the
npiet `roll` limitation discovered during development.

## Verify and rebuild

```sh
# All tests run sequentially; no npm packages are needed.
docker run --rm --network none -v "$PWD:/work" --entrypoint npm skyforge-piet test

# Rebuild and verify that every executable pixel is identical.
docker run --rm -v "$PWD:/work" --entrypoint node skyforge-piet scripts/rebuild-check.mjs
```

Use the same PowerShell `--mount` form above instead of `-v "$PWD:/work"`.
With Node 22+ and npiet on PATH, use `npm test` and `npm run build` directly.

Evidence is checked in: [circular tests](TEST-RESULTS.md), [574 before/after
comparisons](equivalence-results.json), [artwork coverage](layout-verification.json),
and [tracking results](tracking/test-results.json), plus the
[SGP4 epoch comparisons](sgp4/test-results.json) and
[zero-drag propagation comparisons](sgp4/secular-test-results.json), and
[636 integrated signed-B* cases](sgp4/full-test-results.json). Tests retain strict timeouts
and execute actual PNG files in unmodified npiet.

## Development history

The [development log](docs/DEVELOPMENT-LOG.md) preserves bugs, failed hypotheses,
interpreter quirks, fixes, and validation results. Selected full traces are
compressed under `logs/`. `npm test` saves all suite output in timestamped
`logs/runs/` directories, including failures. GitHub Actions also uploads test
evidence for 90 days; notable findings belong in the permanent development log.

## License

Project code and PNG programs: [MIT](LICENSE). The separately vendored
[npiet interpreter](https://www.bertnase.de/npiet/) retains its original
[GPL-2.0 license](vendor/COPYING). See [circular-program documentation](CIRCULAR.md)
for interpreter provenance and the original challenge.
The independent SGP4 test oracle and verification fixtures retain their
upstream [Unlicense](vendor/sgp4-reference/LICENSE), with pinned
[provenance](vendor/sgp4-reference/provenance.json).
