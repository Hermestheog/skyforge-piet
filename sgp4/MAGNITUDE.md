# When is a satellite brightest?

[magnitude.png](magnitude.png) finds brightness-limited observing windows.
The PNG reads the TLE and station packet, propagates the orbit, checks
illumination and twilight, and estimates apparent magnitude in Piet.
Smaller magnitudes mean brighter objects. All examples use **synthetic**
brightness calibrations. They demonstrate the algorithm and make no
claim about the measured brightness of these satellites.

## Try it

Use unmodified 64-bit npiet with PNG support from the repository root.

~~~sh
npiet -q -w -uu -cs 1 sgp4/magnitude.png < examples/magnitude-near.txt
npiet -q -w -uu -cs 1 sgp4/magnitude.png < examples/magnitude-deep.txt
npiet -q -w -uu -cs 1 sgp4/magnitude.png < examples/magnitude-split.txt
~~~

PowerShell with the [Docker build](../README.md)

~~~powershell
Get-Content examples/magnitude-near.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/magnitude.png
~~~

In the [near-Earth example](../examples/magnitude-near.txt), satellite 06251
passes the magnitude 4.0 threshold twice on 2006-06-25. Compare the
[brightness output](../examples/magnitude-near.expected.txt) with the
[geometric pass](../examples/optical-near.expected.txt).

| Event | UTC | Apparent magnitude |
|---|---|---|
| First qualifying sample | 01:52:47.857 | 3.999 |
| Brightest sample | 01:53:30.278 | 3.594 |
| Last qualifying sample | 01:54:25.514 | 4.000 |

Peak brightness comes about 43 seconds after maximum elevation.
At that instant the satellite is 28.253° above the horizon, the phase
angle is 73.118° and the atmosphere adds 0.421 magnitude.
The [deep-space case](../examples/magnitude-deep.expected.txt) and
[split pass](../examples/magnitude-split.expected.txt) illustrate other boundaries.

## Input and output

Keep all 12 [optical input lines and bounds](OPTICAL.md#input).
Append three signed decimal integers, one per line, in thousandths of a magnitude.

| Line | Meaning | Inclusive range | Near example |
|---|---|---|---|
| 13 | Full-phase vacuum magnitude M0 at 1000 km and 1 AU from the Sun | −10000 to 20000 | 3000 |
| 14 | Site extinction k per air mass | 0 to 1000 | 200 |
| 15 | Faintest permitted apparent magnitude | −10000 to 30000 | 4000 |

Check the phase convention before using a catalog magnitude. For this model
subtract 2.5 log10(π) from a 90° phase calibration at the same distances.

Each window has 21 integers. Read columns 1–16 as in the
[optical format](OPTICAL.md#output), with every peak field measured at
**maximum brightness**. A boundary code of 8 means the sample met all
geometric conditions but was too faint or the phase factor was unresolved.

| Columns | Meaning |
|---|---|
| 17–19 | Start, brightest and end magnitudes in millimagnitudes |
| 20 | Phase angle at brightest sample in millidegrees |
| 21 | Atmospheric loss there in millimagnitudes |

Require the seven-integer optical footer. Status 0 confirms the rows,
2 means no qualifying window and 1 invalidates all output. Discard
incomplete runs. The magnitude limit includes equality before rounding.

## Model and numerical checks

The [assembler](magnitude.mjs) emits integer stack operations. The PNG
uses the [station](STATION.md) and [solar geometry](ECLIPSE.md) routines.
It finds the angle θ between satellite-to-observer and satellite-to-Sun
vectors with a cross product, dot product and CORDIC atan2. The
[diffuse sphere model](https://indico.esa.int/event/541/attachments/6306/10969/ESA-TECQI-HO-2024-002968%20-%20ESA%27s%20Space%20Debris%20Mitigation%20Requirements%20-%20training.pdf#page=115)
uses θ in radians, slant range r in km and solar distance d in AU.

~~~text
Φ = (sin θ + (π − θ) cos θ) / π
m = M0 + 5 log10(r / 1000) + 5 log10(d) − 2.5 log10(Φ) + k X
~~~

For [Young's air mass approximation](https://www.osti.gov/servlets/purl/1039404#page=22),
x is the sine of geometric elevation clipped to [0,1].

~~~text
X = (1.002432 x² + 0.148386 x + 0.0096467)
  / (x³ + 0.149864 x² + 0.0102963 x + 0.000303978)
~~~

Logarithms use a scale of 10⁸, binary normalization to [1,2) and
the odd series for atanh((u−1)/(u+1)) through degree 17.
Nonpositive phase factors fail the filter. Piet compares micromagnitudes
and uses the minimum scan step throughout geometric access, even when
too faint. It bisects edges to within 250 ms and refines the best sampled
neighborhood. Short events between samples and multiple local maxima
can escape detection. Flat peaks can have uncertain timing. The model
omits attitude, glints, terrain, weather, moonlight and detector response.

The [test suite](magnitude-test.mjs) runs the PNG and compares against a
[floating-point reference](magnitude-reference.mjs) with Vallado propagation,
a separate triangle calculation of phase, direct logarithms and dense
one-second sampling with finer edge and peak searches. Vallado checks
the orbital calculation. Photometric comparisons measure numerical
agreement under shared assumptions. Actual visibility requires observations.

## Results for b7d4238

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

| Quantity | Largest absolute difference | Test limit |
|---|---:|---:|
| Window edge | 232 ms | 1000 ms |
| Near-Earth brightest time | 92 ms | 2000 ms |
| Deep-space brightest time | 736 ms | 15000 ms |
| Brightest magnitude vs reference minimum | 0.0004464 mag | 0.003 mag |
| Apparent magnitude at returned times | 0.0005268 mag | 0.003 mag |
| Phase at peak | 0.000934° | 0.01° |
| Atmospheric loss at peak | 0.0004975 mag | 0.002 mag |
