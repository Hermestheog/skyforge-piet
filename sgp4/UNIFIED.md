# Automatic SGP4 in one Piet image

[unified.png](unified.png) reads ten integers and writes a method code and
a TEME state. The same file runs both examples. It requires unmodified
64-bit npiet 1.3h with PNG support. No external calculator or branch flag
is needed.

## Run

From the repository root on a POSIX shell, run

~~~sh
npiet -q -w -uu -cs 1 sgp4/unified.png < examples/unified-near.txt
npiet -q -w -uu -cs 1 sgp4/unified.png < examples/unified-deep.txt
~~~

Or use the Docker image built in the [README](../README.md).

~~~sh
docker run --rm -i --network none -v "$PWD:/work:ro" skyforge-piet -q -w -uu -cs 1 sgp4/unified.png < examples/unified-deep.txt
~~~

In PowerShell, use

~~~powershell
Get-Content examples/unified-near.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/unified.png
~~~

The [near-Earth example](../examples/unified-near.txt) uses satellite 6251
at +120 minutes. Its [result](../examples/unified-near.expected.txt) is

~~~text
0 1 -3935697 409110 5471335 -3374784 -6635212 -1942056
~~~

The [deep-space example](../examples/unified-deep.txt) uses satellite 8195
at +1440 minutes. Its [result](../examples/unified-deep.expected.txt) is

~~~text
0 2 2890806 -15446438 948770 2654407 -2909345 4486436
~~~

## Interface

The first two fields specify the epoch. The remaining eight follow the
[near-Earth interface](FULL.md). Use scaled signed 32-bit decimal integers,
one per line. Supply the original TLE motion before gravity correction.
The PNG accepts numeric elements. For raw TLE text, use
[the native reader and propagator](TLE.md).

| Line | Field | Encoding | Inclusive range |
|---|---|---|---|
| 1 | Epoch day offset from JD 2451544.5 | days | -36525 to 36525 |
| 2 | Time after midnight | milliseconds | 0 to 86399999 |
| 3 | Kozai mean motion | rev/day × 1e8 | 68754936 to 1700000000 |
| 4 | Eccentricity | × 1e7 | 0 to 8000000 |
| 5 | Inclination | degrees × 1e4 | 0 to 1718873 |
| 6 | Right ascension of ascending node | degrees × 1e4 | 0 to 3600000 |
| 7 | Argument of perigee | degrees × 1e4 | 0 to 3600000 |
| 8 | Mean anomaly at epoch | degrees × 1e4 | 0 to 3600000 |
| 9 | Elapsed time | seconds | -172800 to 172800 |
| 10 | Signed B* | inverse Earth radii × 1e9 | -1000000000 to 1000000000 |

Output fields are `status method x y z vx vy vz`. Positions are metres and
velocities are millimetres per second in TEME. Success has status 0.

| Method | Recovered period | Additional limits |
|---|---|---|
| 1, near-Earth | under 225 minutes | ±24 hours, eccentricity ≤ 0.25, inclination ≤ 170° |
| 2, deep space | at least 225 minutes | ±48 hours, absolute B* ≤ 0.02, initial perigee ≥ 200 km |

Each branch retains its [near-Earth](FULL.md) or [deep-space](DEEP.md)
numerical and propagated-state checks. The unified period test replaces
their conservative motion cutoffs near 225 minutes. A failure returns
`1 0 0 0 0 0 0 0`. There is no fallback to the other propagator. Unreadable
and missing inputs use physical error paths. Use canonical tokens because
npiet can accept numeric prefixes, ignore extras and wrap oversized tokens.

## How the image chooses

[selector.mjs](selector.mjs) assembles WGS-72 un-Kozai gravity correction
instructions. It uses 12 decimal places for geometry and 15 for the final
correction. The condition is equivalent to comparing the recovered motion
with 6.4 revolutions per day. The cross product uses the original motion,
so the decision preserves information lost by rounding a recovered period.

For the selector alone the trial motion used to compute the correction
is limited to 6.3–6.5 revolutions per day. Within the allowed eccentricities,
the correction at the transition is too small to switch the method outside
that interval. Both propagation branches use the original input motion.
Fixed-point decisions arbitrarily close to a threshold can still be sensitive
to rounding.

A Piet pointer at instruction 42886 turns clockwise for near-Earth or
continues straight along the outer column for deep space. Each branch
has its own output and halt block. The [map](unified-instruction-map.json)
stores [x, y, op, label] tuples indexed by [assembly](unified-program.pietasm)
instruction number. [Build metadata](unified-build.json) gives branch offsets
and pixel and PNG hashes.

## Reproduce

~~~sh
node sgp4/unified-build.mjs
node sgp4/unified-test.mjs
node sgp4/selector-audit.mjs
~~~

The main test executes the PNG directly in npiet. It checks pinned hashes,
initializes Vallado on the encoded elements and compares the method and all
six components. For the published examples it also checks the source vectors
and exact agreement with the standalone programs. The checked-in standalone
reports provide fixtures. Running `npm test` regenerates those reports before
testing the unified image.

The optional selector audit replays the emitted stack instructions up to
the pointer with signed integer range checks. It tests the two neighboring
motion tokens around each of 6,000 Vallado transitions. These diagnostics
are counted separately from PNG executions.

## Verification on 71394a4

[GitHub Actions](https://github.com/Hermestheog/skyforge-piet/actions/runs/49123329610)
passed all 20 suites and reproduced all 17 images. The [unified report](unified-test-results.json)
contains 503 valid executions and 47 rejections. Every method agreed with
Vallado, including 76 boundary tests. A raw 6.4 rev/day cutoff would disagree
in 32 cases. The [selector replay](selector-audit-results.json) passed 12,000
additional decisions.

| Method | Valid states | Published subset | Maximum published position error | Maximum published velocity error |
|---|---:|---:|---:|---:|
| Near-Earth | 139 | 104 | 45.082 m | 56.396 mm/s |
| Deep space | 364 | 317 | 11.759 m | 5.015 mm/s |

The table uses Euclidean vector norms rounded upward. The test retains
the standalone acceptance criteria of 100 m and 100 mm/s per component
for near-Earth and per vector for deep space. The report stores those
respective metrics. On every published input all six integer output
components matched the corresponding standalone program exactly.
These are sampled errors, without a guarantee for arbitrary elements.
