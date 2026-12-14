# Integrated deep-space SGP4 in Piet

[deep.png](deep.png) takes ten integers and emits a TEME position and velocity.
One invocation starts from the supplied epoch. It needs no precomputed gravity
rates, resonance flags, periodic coefficients or previous integrator state.

## Run

From the repository root with unmodified 64-bit npiet and PNG support, run

~~~sh
npiet -q -w -uu -cs 1 sgp4/deep.png < examples/deep-half-day.txt
~~~

Or use the Docker image built in the [README](../README.md).

~~~sh
docker run --rm -i --network none -v "$PWD:/work:ro" skyforge-piet -q -w -uu -cs 1 sgp4/deep.png < examples/deep-half-day.txt
~~~

The [example](../examples/deep-half-day.txt) propagates a half-day orbit
48 hours backward with negative B*. Its [expected output](../examples/deep-half-day.expected.txt) is

~~~text
0 -11178693 1681586 -2843614 5059480 -3516266 -3919007
~~~

The seven fields are status, x, y, z in metres and vx, vy, vz in millimetres
per second. Status 0 indicates success. Status 1 and six zeros indicate a
rejected input or state. The precision of the units exceeds the accuracy
demonstrated by the tests.

## Input

Use one signed 32-bit decimal integer per line. Round scaled values to the
nearest integer. The host can parse a TLE and encode units. All orbital
calculations execute in the PNG.

| Line | Quantity | Inclusive encoded range |
|---|---|---|
| 1 | Midnight day offset from JD 2451544.5 | -36525 to 36525 |
| 2 | Milliseconds past midnight | 0 to 86399999 |
| 3 | Eccentricity × 1e8 | 0 to 80000000 |
| 4 | Argument of perigee in radians × 1e8 | 0 to 628318530 |
| 5 | Inclination in radians × 1e8 | 0 to 300000000 |
| 6 | Ascending node in radians × 1e8 | 0 to 628318530 |
| 7 | TLE Kozai mean motion in rad/min × 1e10 | 30000000 to 278000000 |
| 8 | Mean anomaly in radians × 1e8 | 0 to 628318530 |
| 9 | Signed B* in inverse Earth radii × 1e9 | -20000000 to 20000000 |
| 10 | Elapsed seconds | -172800 to 172800 |

Convert revolutions per day to rad/min by multiplying by 2π/1440 before
encoding line 7. Supplying already recovered motion would apply the gravity
correction twice. npiet can accept numeric prefixes and wrap oversized input,
so use canonical integers.

The image requires a computed initial perigee altitude of at least 200 km.
This keeps the atmospheric model in the constant 78 km regime. It rejects
mean eccentricity below -0.001, corrected eccentricity outside [0, 0.9),
unresolved [periodic geometry](DPPER.md), and final radius below one Earth
radius. The near-Earth image is separate. Input and intermediate rounding can
affect decisions close to domain, resonance and angle boundaries.

## Calculation

The assembler emits fixed-point integer and stack instructions for WGS-72
mean-motion recovery, secular gravity rates, signed drag, [dscom](DSCOM.md),
[dsinit](DSINIT.md), [dspace](DSPACE.md), and [dpper](DPPER.md). The integrator
uses up to four signed 720-minute steps with a fractional remainder.
Deep-space SGP4 uses simplified drag even at high perigee. The image applies
cc1, cc4, nodecf and t2cof, including the node contribution to resonant mean
anomaly. It reflects negative corrected inclination before recomputing
inclination-dependent coefficients, solving Kepler's equation and applying
short-period corrections in the shared TEME emitter.

## Reproduce the comparisons

~~~sh
node sgp4/deep-build.mjs
node sgp4/deep-test.mjs
~~~

The test requires npiet on PATH. It checks the pinned reference hashes,
calls Vallado sgp4init and sgp4 in a separate VM, and measures Euclidean
errors for the position and velocity vectors separately. The limits are
100 m and 100 mm/s. For published cases, it also checks the original TLE
against tcppver.out, records quantization effects, and compares the actual
PNG output directly with the published values. The [report](deep-test-results.json)
includes individual inputs, results, excluded TLE records and error norms.

## Verified results

[CI](https://github.com/Hermestheog/skyforge-piet/actions/runs/49120468353)
passed 426 state comparisons and 41 rejection cases. Counts include 68
nonresonant, 202 synchronous and 156 half-day states. The 317 published
vectors from 15 eligible TLEs are included in those 426 comparisons.

| Reference | States | Maximum position error | Maximum velocity error |
|---|---:|---:|---:|
| Vallado with PNG input precision | 426 | 10.058 m | 5.013 mm/s |
| Published tcppver.out | 317 | 11.759 m | 5.015 mm/s |

Maxima are rounded upward. They describe the tested samples. The original
TLE run agreed with published states to within 0.000009 m and 0.000853 mm/s.
Encoding the inputs changed those reference states by up to 8.656 m and
6.308 mm/s before Piet arithmetic.
