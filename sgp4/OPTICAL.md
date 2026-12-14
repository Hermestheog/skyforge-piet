# Optical pass prediction in Piet

[optical.png](optical.png) finds intervals when the satellite is high enough,
the observer's sky is dark enough and the satellite is in full sunlight.
A single run parses a TLE and UTC, selects an SGP4 method, evaluates all
three conditions at each sample and refines each qualifying interval.
The PNG also reports which conditions restricted each end of the interval.

This is a geometric observing forecast. It cannot guarantee detection by
eye or camera. Satellite size, reflectivity, attitude, phase angle, Moon,
weather, terrain, atmospheric extinction and instrument sensitivity all
affect observations.

## Try it

Run unmodified 64-bit npiet with PNG support from the repository root.

~~~sh
npiet -q -w -uu -cs 1 sgp4/optical.png < examples/optical-near.txt
npiet -q -w -uu -cs 1 sgp4/optical.png < examples/optical-deep.txt
npiet -q -w -uu -cs 1 sgp4/optical.png < examples/optical-split.txt
~~~

In PowerShell with the [Docker build](../README.md), use

~~~powershell
Get-Content examples/optical-near.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/optical.png
~~~

The [near-Earth example](../examples/optical-near.txt) observes satellite
06251 from 35.53° N, 82.84° W on 2006-06-25. The [output](../examples/optical-near.expected.txt) is

~~~text
1 0 138877 363090 505953 32292 307435 236389 174239 666942 30 -10644 -11232 -11603 1 4
0 0 1 1 59 57 103
~~~

| Event | UTC | Azimuth | Sun elevation |
|---|---|---:|---:|
| Satellite clears 5° | 01:49:02.857 | 307.435° | −10.644° |
| Highest eligible elevation of 32.292° | 01:52:47.070 | 236.389° | −11.232° |
| Last eligible sample before penumbra | 01:55:09.933 | 174.239° | −11.603° |

The [deep-space example](../examples/optical-deep.txt) starts in shadow.
The [window](../examples/optical-deep.expected.txt) opens when full sunlight
returns and ends at morning twilight. In the [synthetic equinox case](../examples/optical-split.txt),
an eclipse divides one continuous above-mask pass into
[two optical windows](../examples/optical-split.expected.txt). Its shifted
TLE epoch is a geometry test, with no historical observation implied.

## Input

Use the eleven [adaptive schedule lines](SCHEDULE.md), then append the
maximum permitted Sun elevation. Preserve both 69-column TLE lines.

| Lines | Value |
|---|---|
| 1–7 | [Station packet](STATION.md) with TLE, UTC start, latitude, longitude, height and carrier |
| 8 | Search duration in seconds, 1–86400 |
| 9 | Maximum step in seconds, 1–600 |
| 10 | Satellite minimum elevation in millidegrees, 0–89000 |
| 11 | Minimum step in seconds, 1 through the maximum step |
| 12 | Maximum station Sun elevation in millidegrees, −18000 through 0 |

For example, −6000 selects a Sun elevation of −6° or lower. Use ASCII
minus signs in the packet. The Sun and satellite thresholds include
equality. Both penumbra and umbra exclude the satellite, even if the
estimated exposed fraction would round to 100%.

Duration cannot exceed 1440 maximum steps or 8640 minimum steps.
The whole window must fit within ±24 h of the TLE epoch for near Earth
or ±48 h in deep space and finish by the end of 2050. The station and
[eclipse model](ECLIPSE.md) assumptions apply, including UTC as UT1,
a spherical shadow model and geometric elevation without refraction.

## Output

A positive first number identifies a 16-integer optical window. Rows are
chronological. The peak maximizes satellite elevation within that window.

| Columns | Meaning |
|---|---|
| 1 | Sequential window number |
| 2 | Boundary flags, 1 for visible at search start, 2 at search end, 3 both |
| 3–5 | Start, peak and end in milliseconds after the requested UTC start |
| 6 | Peak satellite elevation in millidegrees |
| 7–9 | Start, peak and end azimuths in millidegrees clockwise from north, −1 if undefined |
| 10–11 | Peak slant range in metres and downlink Doppler shift in Hz |
| 12–14 | Station Sun elevation in millidegrees at start, peak and end |
| 15–16 | Conditions outside the start and end edges |

The last two numbers describe the nearest excluded samples. Add 1 for
satellite below mask, 2 for Sun above the twilight limit and 4 for Earth
shadow. For example, 5 means below the mask and in shadow. Zero means
the search boundary cut off that end of the event.

A mandatory seven-integer completion line starts with zero.

~~~text
0 status method windows scan_samples shortened_steps total_evaluations
~~~

Status 0 confirms the results. Status 2 indicates an empty search.
Method 1 is near Earth and 2 deep space. Discard all rows when the
completion line is missing or reports status 1, which clears the other
fields after status. See [schedule counters](SCHEDULE.md) for details.

## How sampling works

The [assembler](optical.mjs) combines [station geometry](station.mjs),
[solar and shadow calculations](eclipse.mjs) and the [pass search](pass.mjs).
It uses three time estimates based on distance to the elevation mask,
angular distance to the twilight limit at 0.00008 rad/s and distance to
the outer shadow boundary at 12 km/s. On the dayside the satellite must
first reach the terminator plane. Inside a window, Piet takes the shortest
estimate to watch for an exit. Outside, it takes the longest time estimate
among the failed conditions because all must clear. The requested step
bounds and exact window end constrain the result.

Piet bisects each detected transition to a bracket at most 250 ms wide
and returns the inside samples. It refines a local elevation maximum
within one maximum step of the highest sampled point. The saved scan
position lets the same loop find additional intervals. Sampling can miss
a brief window or gap, especially with a large minimum step. A flat or
multi-peaked arc can make peak time sensitive to rounding. The bracket
width describes numerical refinement only.

## Independent checks

~~~sh
node sgp4/optical-build.mjs
node sgp4/optical-test.mjs
~~~

The [test](optical-test.mjs) calls the pinned Vallado SGP4 JavaScript port
and the independent [station](station-reference.mjs) and
[solar](eclipse-reference.mjs) equations. It enumerates eligible samples
on a one-second grid, resolves edges at 1 ms, and searches around the
highest second at 10 ms intervals. It verifies window counts, ordering,
clipping, excluded conditions, event times and peak elevation. It also
checks all three eligibility conditions and the reported geometry at each
returned start, peak and end. The reference grid itself can miss events
shorter than one second.

## Results for 3a5c08a

The [optical report](optical-test-results.json) covers 15 valid searches
and 14 rejected or failed packets. Five valid searches were empty.
All 13 predicted windows matched the independent scan in count, order,
boundary flags and limiting conditions. All 39 start, peak and end samples
satisfied the independent eligibility checks. A full-day run found two
windows. The synthetic eclipse split the otherwise uninterrupted interval
at offsets 240.098 and 4187.903 s, within 51 ms of the reference edges.

| Quantity | Largest absolute difference, rounded up | Limit |
|---|---:|---:|
| Window boundary | 215 ms | 1000 ms |
| Near-Earth peak time | 70 ms | 2000 ms |
| Deep-space peak time | 1574 ms | 15000 ms |
| Peak elevation | 0.000993° | 0.02° |
| Sun elevation | 0.000996° | 0.002° |
| Azimuth | 0.000939° | 0.05° |
| Range | 3.458 m | 105 m |
| Doppler shift | 0.903 Hz | 20 Hz |

These are numerical differences for the tested inputs. They do not
measure real-world observation accuracy. The [CI run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49189179330)
preserved [all 27 suite logs](../logs/runs/2026-12-14T01-06-13-425Z/manifest.json).
