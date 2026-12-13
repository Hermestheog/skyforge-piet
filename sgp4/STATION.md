# UTC ground-station tracking in Piet

[station.png](station.png) reads one observation and returns one tracking
solution. All parsing, time conversion, SGP4 propagation, station geometry
and radio calculations execute as integer Piet instructions. The PNG runs
by itself in unmodified 64-bit npiet with PNG support.

## Try it

From the repository root in a POSIX shell, run

~~~sh
npiet -q -w -uu -cs 1 sgp4/station.png < examples/station-near.txt
npiet -q -w -uu -cs 1 sgp4/station.png < examples/station-deep.txt
~~~

In PowerShell with the [Docker build](../README.md), run

~~~powershell
Get-Content examples/station-deep.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/station.png
~~~

The [near-Earth packet](../examples/station-near.txt) gives [this output](../examples/station-near.expected.txt)
for satellite 00005 at 2000-06-28T12:50:19.734Z.

~~~text
0 1 64800000 5568540 4492068 3863875 -4209103 5159720 2744853 120679 41606 2355771 3041546 -15983 1
~~~

At 35.53° N, 82.84° W and 640 m ellipsoidal height, the satellite is
41.606° above the horizon at azimuth 120.679°. It is receding at
3041.546 m/s. A 1575.420 MHz carrier shifts down by 15983 Hz.
The [deep-space packet](../examples/station-deep.txt) uses a time 501 ms
before satellite 08195's rounded epoch. Compare its [expected output](../examples/station-deep.expected.txt).

## Input

Supply ASCII with LF or CRLF. Preserve the two 69-column [TLE lines](TLE.md)
including their checksums. Replace the elapsed seconds line with these five lines.

| Line | Value | Accepted range |
|---|---|---|
| 3 | UTC | YYYY-MM-DDTHH:MM:SSZ or YYYY-MM-DDTHH:MM:SS.sssZ |
| 4 | WGS-84 geodetic latitude in microdegrees | −90000000 to 90000000 |
| 5 | East-positive longitude in microdegrees | −180000000 to 180000000 |
| 6 | Ellipsoidal height in metres | −500 to 10000 |
| 7 | Downlink carrier in kHz | 0 to 10000000, zero disables the shift |

Use canonical signed 32-bit decimals for the last four values. npiet's
number reader accepts numeric prefixes, can wrap oversized tokens and
leaves trailing tokens unread. Use uppercase T and Z. Years 1956–2057
cover the TLE century pivot and the allowed propagation windows. The image
checks Gregorian month lengths, including 2000-02-29, and treats every
day as 86400 seconds. Leap-second labels and zone offsets are unsupported.

## Output

Read 15 whitespace-separated integers.

| Columns | Meaning |
|---|---|
| 1–3 | Status 0, method 1 near Earth or 2 deep space, signed elapsed milliseconds |
| 4–6 | TEME x, y, z in metres |
| 7–9 | TEME vx, vy, vz in mm/s |
| 10–11 | Azimuth clockwise from north and elevation in millidegrees |
| 12–13 | Slant range in metres and range rate in mm/s, positive receding |
| 14–15 | First-order received frequency shift in Hz and geometric visibility (0 or 1) |

Azimuth is −1 when the computed horizontal separation is at most 1 m.
At a pole, longitude defines the local meridian. Visibility means the
computed up component is nonnegative. Terrain, refraction, light time
and antenna masks are omitted. Any detected error returns 1 followed by
14 zeros. The [unified orbit limits](UNIFIED.md) apply, including ±24 h
near Earth and ±48 h in deep space.

## Model and independent checks

The image rounds the eight TLE fractional-day digits to milliseconds.
It subtracts midnight day counts and millisecond offsets separately,
then carries signed millisecond ticks through drag, secular evolution,
resonance and periodics. The observation time drives [sidereal rotation](deep-time.mjs).
SGP4 uses WGS-72. The observing site uses WGS-84 with a = 6378137 m
and eccentricity squared rounded to 0.00669438.

For latitude φ, the prime vertical radius is N = a / √(1 − e² sin²φ).
Rotate TEME into the station meridian by GMST + longitude. Subtract
((N + h) cosφ, 0, (N (1 − e²) + h) sinφ), then project into east,
north and up. Use atan2(east, north) and atan2(up, horizontal).
Range rate is the line-of-sight projection of satellite velocity minus
station velocity, with Earth rate 0.00007292115 rad/s. The equivalent
rotating-frame correction differs by a vector perpendicular to the line
of sight. Doppler shift is −frequency × range rate / c with
c = 299792458 m/s. UT1 is approximated by UTC, with zero polar motion,
length-of-day adjustment and extra equation-of-equinoxes terms.

Run `node sgp4/station-build.mjs` then `node sgp4/station-test.mjs` with
npiet on PATH. The [test](station-test.mjs) verifies [reference hashes](../vendor/sgp4-reference/provenance.json)
and runs the Vallado JavaScript port at the requested instant using the
unrounded TLE epoch. It also compares published vectors and prior integer
Piet results. The 421 published cases include 73 labeled checksum-only
copies of 33335 as documented in [TLE verification](TLE.md).

For tracking, the test independently rotates position and velocity to
Earth-fixed coordinates, subtracts Earth rotation, and uses south-east-zenith
coordinates in double precision. It follows Vallado's
[teme2ecef](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/matlab/teme2ecef.m),
[site](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/matlab/site.m) and
[rv2razel](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/matlab/rv2razel.m).
It checks the geometry against CelesTrak's
[TestAzEl fixture](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/python/tests/astro/twobody/test_frame_conversions.py)
using that fixture's [6378.1363 km radius](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/python/src/valladopy/constants.py).
The MATLAB programs are source references. Visibility and Doppler are
derived checks. No observed radio or pointing data are used.

## Results for 6dd6c0f

[CI](https://github.com/Hermestheog/skyforge-piet/actions/runs/49132434399) passed all 22 suites. The [station report](station-test-results.json)
records 120 near-Earth and 373 deep-space solutions, including 143 above
the geometric horizon. All 51 rejection packets returned the error vector.
Every elapsed time, method and visibility flag matched. All six TEME
integers matched the previous image for all 421 published comparisons.

| Quantity | Maximum absolute error, rounded up | Limit |
|---|---:|---:|
| TEME position norm, both references | 45.082 m | 100 m |
| TEME velocity norm, both references | 56.396 mm/s | 100 mm/s |
| Azimuth, shortest arc | 0.001792° | 0.05° |
| Elevation | 0.001003° | 0.02° |
| Range | 40.674 m | 105 m |
| Range rate | 161.705 mm/s | 500 mm/s |
| Doppler | 1.048 Hz | 20 Hz |

Against the unrounded-epoch JavaScript propagation alone the maxima were
44.462 m and 55.646 mm/s, rounded up. These are sample errors. Near the
horizon small errors can change visibility, and azimuth becomes ill-conditioned
near zenith. The sampled packets do not exercise the undefined azimuth sentinel.
