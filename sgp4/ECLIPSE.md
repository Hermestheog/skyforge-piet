# Solar illumination and Earth-shadow prediction in Piet

[eclipse.png](eclipse.png) reads a raw TLE, UTC, observing site and search
settings. The image computes SGP4, the Sun vector, station angles, shadow
state and an estimated illuminated fraction. It prints the initial state,
each detected transition and a completion line. No host-side orbit,
ephemeris or stepping code runs with the PNG.

## Run it

From the repository root using unmodified 64-bit npiet with PNG support, run

~~~sh
npiet -q -w -uu -cs 1 sgp4/eclipse.png < examples/eclipse-instant.txt
npiet -q -w -uu -cs 1 sgp4/eclipse.png < examples/eclipse-near.txt
npiet -q -w -uu -cs 1 sgp4/eclipse.png < examples/eclipse-deep.txt
~~~

In PowerShell with the [Docker build](../README.md), use

~~~powershell
Get-Content examples/eclipse-deep.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/eclipse.png
~~~

| Input | What to look for | Output |
|---|---|---|
| [Instant](../examples/eclipse-instant.txt) | Partly obscured Sun, estimated 49.6% exposed | [Two lines](../examples/eclipse-instant.expected.txt) |
| [Near Earth](../examples/eclipse-near.txt) | Full sunlight → penumbra → umbra → penumbra → full sunlight | [Four contacts](../examples/eclipse-near.expected.txt) |
| [Deep space](../examples/eclipse-deep.txt) | Both exits within 120 seconds | [Two contacts](../examples/eclipse-deep.expected.txt) |
| [Synthetic grazing regression](../examples/eclipse-grazing.txt) | Partial eclipse between two sunlit endpoints | [Two contacts](../examples/eclipse-grazing.expected.txt) |

The deep-space example starts at 2006-06-25T07:58:18.144Z.

~~~text
1 0 2 0 -21896 20792 0 -9650527 139234621 60363163
2 42331 1 1 -21812 21918 0 -9651763 139234552 60363132
3 64083 0 1000 -21769 22488 1 -9652399 139234517 60363116
0 0 2 3 0 39 120000
~~~

Satellite 08195 leaves umbra at 07:59:00.475Z. At 07:59:22.227Z
it is fully sunlit, 22.488° above the station horizon, with the Sun
21.769° below it. The optical candidate flag turns on for this sample.

## Input

Use the seven [station lines](STATION.md) including the two 69-character
TLE records. The carrier field is retained for compatibility. Use zero
when preparing a new eclipse packet. Append two integer lines.

| Line | Value | Bounds |
|---|---|---|
| 8 | Duration in seconds | 0–86400. Use zero for one instant |
| 9 | Maximum scan step in seconds | 1–600, required even for one instant |

Duration may span at most 8640 maximum steps. The entire window must fit
in the [propagation domain](UNIFIED.md), within ±24 h near Earth or ±48 h
in deep space. The solar model limits the last UTC date to 2050-12-31.
The existing UTC parser covers the lower limit imposed by TLE epochs.
All station time, geometry and npiet token limitations apply.

## Output protocol

A row beginning with a positive integer contains ten values.

| Column | Meaning |
|---|---|
| 1 | Sequential row number. Row 1 is always the initial state |
| 2 | Milliseconds since the requested start, zero for the initial state |
| 3 | 0 full sunlight, 1 penumbra only, 2 umbra |
| 4 | Estimated exposed solar disc in parts per thousand |
| 5–6 | Topocentric Sun elevation and satellite elevation in millidegrees |
| 7 | Optical candidate, 1 when fully sunlit, satellite at or above the geometric horizon and Sun at or below −6° |
| 8–10 | Geocentric equatorial Sun vector x, y, z in km |

Only a change in shadow state triggers another row. The station flag
is evaluated at those samples. It does not establish an optical visibility
window. Brightness depends on satellite attitude, phase, atmosphere and
other conditions. No magnitude, irradiance or ground illuminance is inferred.

A mandatory seven-integer footer begins with zero.

~~~text
0 status method rows final_shadow evaluations duration_ms
~~~

Status 0 means success. Method 1 is near Earth and 2 deep space.
Status 1 clears the remaining values. Discard all rows if the footer is
missing or reports an error. A sampled decay can invalidate an earlier row.

## Model and search

The [Piet assembler](eclipse.mjs) emits fixed-point arithmetic. The solar
model uses Vallado Algorithm 29 with separate whole days and subday
milliseconds measured from J2000 noon. It treats the low-precision
equatorial direction as TEME of date and uses UTC as UT1. The station
calculation includes solar parallax. The published solar model accuracy
is about 0.01°. Matching the same equations more closely does not improve
that physical accuracy.

For Algorithm 34, project the satellite position along the anti-solar
axis and compute the perpendicular distance by a cross product. The
dayside is sunlit. On the nightside, for axial distance h, compare
the perpendicular distance with these cone radii.

~~~text
penumbra = Re sqrt(1 + p²) + p h       p = (Rs + Re) / AU
umbra    = Re sqrt(1 + u²) − u h       u = (Rs − Re) / AU
~~~

The coefficients use Re = 6378.1363 km, Rs = 696000 km and AU =
149597870.7 km. The fixed 1 AU cones follow Vallado even though the
reported Sun vector varies in length. The umbra takes precedence.
Within the penumbra, the image maps the transverse distance between
the two boundaries to x from −1 to 1. It estimates the exposed circular
segment as ½ + (asin(x) + x sqrt(1 − x²)) / π, approximating the
Earth limb locally by a straight line. The state takes precedence over
the rounded fraction. Earth's oblateness, atmospheric absorption,
refraction, lunar occultations and limb darkening are omitted.

Piet limits each scan step using the nearer cone clearance on the
nightside or the distance to the terminator plane on the dayside.
It budgets 12 km/s, with a one-second minimum and the user-specified
maximum. A change is bisected to a bracket no wider than 125 ms.
The image emits the new side and revisits the saved scan endpoint,
so a single step can yield more than one contact. The one-second floor
can miss a very short grazing event. Large windows may be slow in npiet.

## Independent reproduction

~~~sh
node sgp4/eclipse-build.mjs
node sgp4/eclipse-test.mjs
~~~

The [test](eclipse-test.mjs) runs each packet in npiet. The separate
[double-precision reference](eclipse-reference.mjs) uses the
[pinned Vallado SGP4 port](../vendor/sgp4-reference/provenance.json)
and implements the following CelesTrak sources at commit 8605af60f2dd1ef40f10bae99d4a1255d8018d65.

- [Sun position and conical shadow](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/python/src/valladopy/astro/celestial/sun.py)
- [Ecliptic parameters and obliquity](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/python/src/valladopy/astro/celestial/utils.py)
- [Physical constants](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/python/src/valladopy/constants.py)
- [Vallado Example 5-1 and shadow fixture](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/python/tests/astro/celestial/test_sun.py)

The reference uses angles and trigonometric cones, a one-second grid and
millisecond edge refinement. It checks the solar vector and umbra example
against the published fixtures. It also computes two projected circular
discs at fixed 1 AU for an independent check of the illuminated fraction.
Station angles and disc fractions are compared at the UTC instants emitted
by Piet. The reference scan cannot certify subsecond event completeness.
Synthetic epoch shifts exercise geometry and calendar limits only.

## Results for 9d1bbbd

The [npiet evidence](eclipse-test-results.json) covers 21 successful
packets and 12 rejections or propagation failures. All 30 contacts matched
the reference in count, order and shadow state. The test includes two
eclipses in one window, penumbra-only grazing, a synchronous equinox
case, both poles, a decaying orbit and the model date limit.

| Metric | Maximum observed difference, rounded up | Test limit |
|---|---:|---:|
| Contact time | 123 ms | 250 ms |
| Sun vector norm | 8.794 km | 50 km |
| Solar elevation | 0.000993° | 0.002° |
| Satellite elevation | 0.001007° | 0.02° |
| Illuminated fraction | 0.423 percentage points | 2 percentage points |

These are comparisons against the stated mathematical models on the tested
inputs. TLE uncertainty, the low-precision Sun model, the actual atmosphere
and the spherical Earth assumption affect real contact times.

The [clean run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49164517318)
preserved [all 26 suite logs](../logs/runs/2026-12-13T21-14-05-206Z/manifest.json).
