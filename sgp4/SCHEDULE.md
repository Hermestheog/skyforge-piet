# Adaptive pass schedules in Piet

[schedule.png](schedule.png) searches a UTC window and writes one line per
detected pass in chronological order. It selects near-Earth or deep-space
SGP4, changes the time step and refines the events inside one unmodified
64-bit npiet process. There is no host-side stepping or pass list.

## Run a schedule

From the repository root with PNG support in npiet, run

~~~sh
npiet -q -w -uu -cs 1 sgp4/schedule.png < examples/schedule-near.txt
npiet -q -w -uu -cs 1 sgp4/schedule.png < examples/schedule-deep.txt
~~~

In PowerShell with the [Docker build](../README.md), use

~~~powershell
Get-Content examples/schedule-near.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/schedule.png
~~~

The [near-Earth input](../examples/schedule-near.txt) requests 12000 s
from 2000-06-28T12:35:19.734Z with a 0° mask and steps from 30 to
600 seconds. Its [expected output](../examples/schedule-near.expected.txt) is

~~~text
1 0 233645 792624 1877569 44660 222311 144607 74513 2104905 -8027
2 0 8564860 9319433 10830608 82694 256918 170301 86651 2330669 -6619
0 0 1 2 96 88 208
~~~

The second pass peaks at 82.694° after 9319.433 seconds. The final line
confirms two passes with 96 scan samples and 208 total SGP4 evaluations.
The [deep-space example](../examples/schedule-deep.txt) covers 24 hours
at 65° N, 0° E with a 15° mask. See its [two passes](../examples/schedule-deep.expected.txt).

## Input

Use the [station packet](STATION.md) for lines 1–7. Keep the exact two
69-column TLE lines. UTC specifies the inclusive start of the search.
Append four integers, each on its own line.

| Line | Value | Bounds |
|---|---|---|
| 8 | Duration in seconds | 1–86400 |
| 9 | Maximum step in seconds | 1–600 |
| 10 | Elevation mask in millidegrees | 0–89000 |
| 11 | Minimum step in seconds | 1 through the maximum step |

The duration may span at most 1440 maximum steps and 8640 minimum steps.
For a full day, use a maximum of at least 60 s and a minimum of at least
10 s. Equal steps give a fixed sampling grid. The entire interval must
fit within ±24 h of the TLE epoch near Earth or ±48 h in deep space.
The [station assumptions and numeric token limits](STATION.md) apply.
Long schedules can take many minutes in npiet.

## Reading the stream

A positive first number identifies an 11-integer event row.

| Column | Meaning |
|---|---|
| 1 | Pass number from 1 |
| 2 | Boundary flags, 1 visible at window start, 2 visible at window end, 3 both, 0 neither |
| 3–5 | Rise, peak and set offsets in milliseconds from UTC start |
| 6 | Peak elevation in millidegrees |
| 7–9 | Rise, peak and set azimuths in millidegrees clockwise from north, −1 if undefined |
| 10–11 | Range in metres and signed downlink shift in Hz at the peak |

Clipped events use the window boundary. A leading zero identifies the
mandatory seven-integer completion line.

~~~text
0 status method passes scan_samples shortened_steps total_evaluations
~~~

- Status 0 confirms the schedule. Method 1 means near Earth and 2 deep space.
- Status 2 means no qualifying samples. The method and counts remain available.
- Status 1 indicates an input, propagation or loop error. Discard any prior
  event rows. Also discard incomplete output if the completion line is absent.

Scan samples include both endpoints. Shortened steps count adaptive steps
strictly shorter than both the ceiling and remaining window. Total evaluations
also include edge bisections and peak refinement.

## Adaptive stepping and resumption

At each scan time, Piet estimates distance to the elevation-mask cone.
For range R in metres and absolute elevation margin θ in radians it uses
R sin(min(θ, π/2)). It divides that distance by a speed estimate of
12001 + floor(0.000146 R) m/s, allowing for inertial motion and rotation
of the station frame. It clamps the resulting millisecond interval between
the two requested steps and stops exactly at the end. The speed estimate
is a sampling heuristic. The minimum step can override a shorter estimate.

The image saves the first below-mask time after a pass and the proposed
next scan time. It reuses the [single-pass refinement](PASS.md) to bisect
crossings and search for a local maximum. A Piet pointer prints the event
without consuming the return direction. The loop resets the event state
and resumes at the saved next scan time. It stores no growing list of events.

A short pass or gap can still fall between samples. Lower the minimum step
to improve coverage of grazing passes. Local peak refinement assumes a
single maximum near the best scan sample. Flat peaks can have several
seconds of timing uncertainty even when the elevation agrees very closely.

## Verification

~~~sh
node sgp4/schedule-build.mjs
node sgp4/schedule-test.mjs
~~~

The [test](schedule-test.mjs) verifies the pinned Vallado JavaScript port
and uses [independent station equations](station-reference.mjs). It scans
every second, resolves the edges of each detected interval at 1 ms and
checks the neighborhood of the highest second at 10 ms. It compares the
number and order of events, clips, event times and maximum elevation.
Azimuth, range and Doppler use the actual returned times for comparison.
The reference grid itself can miss subsecond phenomena.

## Results at b59eec7

The [npiet report](schedule-test-results.json) covers ten valid windows,
twelve rejections and a separate fixed-step control. All 17 events in
the dense reference were returned in order with matching boundary flags.
The 24-hour near-Earth window found six passes using 386 scan samples
and 734 total evaluations. The deep-space example found two passes.

| Quantity | Largest observed absolute difference, rounded up | Test limit |
|---|---:|---:|
| Rise or set | 232 ms | 1000 ms |
| Near-Earth peak time | 239 ms | 2000 ms |
| Deep-space peak time | 3633 ms | 15000 ms |
| Peak elevation | 0.000888° | 0.02° |
| Azimuth at returned times | 0.000892° | 0.05° |
| Range at returned peak | 4.028 m | 105 m |
| Shift at returned peak | 1.010 Hz | 20 Hz |

For the grazing case use the first seven lines of the near-Earth example
followed by 1800, 600, 44000 and 10, each on a separate line. The dense
reference was above 44° from 748880 through 839172 ms. Piet returned
748930 through 839087 ms with 45 scan samples. Replacing the last line
with 600 gave four samples and no pass. This demonstrates the sampling
tradeoff for one window. These errors are measured on the test inputs.

[CI](https://github.com/Hermestheog/skyforge-piet/actions/runs/49156885013) preserved the [25-suite manifest](../logs/runs/2026-12-13T20-02-53-747Z/manifest.json).
