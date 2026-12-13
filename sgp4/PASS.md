# Predict the first sampled satellite pass in Piet

[pass.png](pass.png) takes a raw TLE, UTC start, ground station and search
settings. One execution predicts the rise, highest elevation and set of
the first sampled interval above an elevation mask. Two Piet loops reuse
the existing SGP4 and station calculations. Only the selected orbital
method runs. No host loop or precomputed orbit is required.

## Run it

From the repository root with unmodified 64-bit npiet and PNG support, run

~~~sh
npiet -q -w -uu -cs 1 sgp4/pass.png < examples/pass-near.txt
npiet -q -w -uu -cs 1 sgp4/pass.png < examples/pass-deep.txt
~~~

For PowerShell with the [Docker build](../README.md), use

~~~powershell
Get-Content examples/pass-near.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/pass.png
~~~

The [near-Earth example](../examples/pass-near.txt) searches 35 minutes
from 2000-06-28T12:35:19.734Z in 120 s steps. Its [output](../examples/pass-near.expected.txt) is

~~~text
0 1 0 233437 792719 1877343 44660 222319 144583 74515 2105051 -8035 69
~~~

| Event | UTC on 2000-06-28 | Azimuth |
|---|---|---:|
| Rise | 12:39:13.171 | 222.319° |
| Peak | 12:48:32.453 | 144.583° |
| Set | 13:06:37.077 | 74.515° |

The peak elevation is 44.660°. Piet evaluated SGP4 69 times.
The [deep-space example](../examples/pass-deep.txt) searches for satellite
08195 above 60° and returns [these 13 integers](../examples/pass-deep.expected.txt).

## Input and limits

Use the [station format](STATION.md) for the first seven lines, treating UTC
as the inclusive start. Keep every TLE space. Append three integer lines.

| Line | Meaning | Bounds |
|---|---|---|
| 8 | Search duration in seconds | 1–86400 |
| 9 | Coarse sampling interval in seconds | 1–600 |
| 10 | Minimum elevation in millidegrees | 0–89000 |

Duration must be at most 1440 times the interval. The entire requested
window must fit within ±24 h of the rounded TLE epoch for near Earth or
±48 h for deep space. All [station assumptions](STATION.md) apply, including
uniform UTC days, UT1 approximated by UTC, zero polar motion, geometric
elevation, WGS-84 site coordinates, WGS-72 propagation and npiet numeric
token limitations. Invalid propagation at a sampled time aborts the search.
A long search may take many minutes in npiet.

## Output

| Column | Meaning |
|---|---|
| 1 | 0 found, 1 invalid input or calculation, 2 no qualifying sample |
| 2 | 1 near Earth, 2 deep space |
| 3 | Boundary flags, add 1 for visible at start and 2 for visible at end of the returned interval when it reaches the window end |
| 4–6 | Rise, peak and set in **milliseconds after the requested UTC start** |
| 7 | Peak elevation in millidegrees |
| 8–10 | Rise, peak and set azimuth in millidegrees clockwise from north, −1 if undefined |
| 11–12 | Peak-time slant range in metres and signed downlink shift in Hz |
| 13 | Number of SGP4 evaluations |

Status 1 clears all remaining fields. Status 2 retains method and count,
with zeros in columns 3–12. A clipped edge reports the window boundary.
A peak in a clipped pass covers only the observed portion.

## How the executable searches

The selector reads the input once. Each branch keeps its input and search
state on the stack, restores a disposable working copy, computes the UTC
day and sidereal angle for the sample, and runs SGP4 and station geometry.
The image pops the working registers before a pointer instruction turns
back to the same branch or continues to the output and halt path.

1. Sample from zero through the exact window end, shortening the last
   step if needed. Stop after the first transition back below the mask.
2. Bisect each bracketed crossing to a width of at most 250 ms. Report
   the inside sample on each edge. Test visibility before rounding elevation.
3. Search within one coarse step of the best sample, restricted to the
   visible interval. Compare two interior elevations and discard the
   lower third until the bracket is at most 250 ms wide. Retain the highest
   evaluated elevation, including endpoints. A guard rejects evaluation 1600.

A complete pass or a gap shorter than the sampling interval can be missed.
Choose a step shorter than the shortest event of interest. The peak
refinement assumes a locally single-peaked arc. Several peaks, a nearly
flat maximum, grazing passes or a near-zenith azimuth can be sensitive to
sampling and fixed-point rounding. Bracket widths are search settings,
not guaranteed physical accuracy.

## Reproduce the comparisons

~~~sh
node sgp4/pass-build.mjs
node sgp4/pass-test.mjs
~~~

The [test](pass-test.mjs) uses the pinned Vallado SGP4 JavaScript port and
the [independent station equations](station-reference.mjs). It scans at
one-second intervals, checks the edges at 1 ms and samples the neighborhood
of the highest second at 10 ms. It compares event times and maximum
elevation directly. It checks azimuth, range and shift at the UTC instants
actually returned by Piet to distinguish timing error from geometry error.
These are calculated comparisons, without observational data.

## Verification at e67043f

The [29-packet report](pass-test-results.json) includes 11 passes, five
windows without a qualifying sample and 13 rejections. Tests include
clipped events, a single visible coarse sample, multiple passes, a shortened
last step, midnight, exact propagation endpoints and synchronous,
half-day resonant and nonresonant deep-space orbits.

| Metric | Maximum measured difference, rounded up | Test limit |
|---|---:|---:|
| Rise or set | 227 ms | 1000 ms |
| Near-Earth peak time | 109 ms | 2000 ms |
| Deep-space peak time | 435 ms | 15000 ms |
| Peak elevation | 0.000598° | 0.02° |
| Azimuth at returned times | 0.000969° | 0.05° |
| Range at returned peak time | 4.863 m | 105 m |
| Doppler at returned peak time | 0.895 Hz | 20 Hz |

The [CI execution](https://github.com/Hermestheog/skyforge-piet/actions/runs/49141215242) includes all
[24 sequential suite logs](../logs/runs/2026-12-13T17-34-56-806Z/manifest.json).
These differences apply to the tested windows only.
