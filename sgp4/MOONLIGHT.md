# Moon-aware observing windows in Piet

[moonlight.png](moonlight.png) predicts when an illuminated satellite is
bright enough, the sky is dark enough and the Moon meets your observing
criteria. It computes the satellite orbit, Sun and Moon in one Piet run.
[moon.png](moon.png) runs the same lunar position calculation on its own.

## Run the programs

From the repository root with unmodified 64-bit npiet and PNG support

~~~sh
printf '0\n43200000\n' | npiet -q -w -uu -cs 1 sgp4/moon.png
npiet -q -w -uu -cs 1 sgp4/moonlight.png < examples/moonlight-nonresonant.txt
npiet -q -w -uu -cs 1 sgp4/moonlight.png < examples/moonlight-near.txt
npiet -q -w -uu -cs 1 sgp4/moonlight.png < examples/moonlight-split.txt
~~~

In PowerShell with the [Docker build](../README.md)

~~~powershell
Get-Content examples/moonlight-nonresonant.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/moonlight.png
~~~

### Choosing a Moon filter

Keep all 15 [brightness input lines and limits](MAGNITUDE.md#input-and-output).
Append two integer lines.

| Line | Inclusive range | Example | Meaning |
|---|---|---|---|
| 16 | 0–1000 | 500 | Apply avoidance at or above 50% illuminated |
| 17 | 0–180000 | 51000 | Require at least 51° between the satellite and Moon centers |

The filter applies only when the geometric lunar center is on or above
the observer's horizon. A zero separation limit disables avoidance.
A zero illumination threshold makes the separation rule apply at any phase.
The comparison uses unrounded angles. Illumination is treated conservatively
within 0.0002 per mille below the threshold to cover fixed-point rounding.

In the [Sydney example](../examples/moonlight-nonresonant.txt) the
[window](../examples/moonlight-nonresonant.expected.txt) opens 1162.457 s
after the start, when separation reaches 51.001°. At peak brightness
the Moon is 78.1% illuminated and 29.812° above the horizon.
In the [near-Earth example](../examples/moonlight-near.expected.txt) the
Moon is below the horizon. In the [synthetic equinox example](../examples/moonlight-split.expected.txt)
Earth shadow ends the first window and lunar avoidance ends the second.

### Read a result

The first 21 integers retain the [brightness format](MAGNITUDE.md#input-and-output).
Edge code 16 means a sample met the other criteria but failed Moon avoidance.
The peak still minimizes predicted apparent magnitude within each window.

| Columns | Meaning |
|---|---|
| 22–24 | Geocentric lunar X, Y, Z in metres at peak, mean equator and equinox of date |
| 25–26 | Moon azimuth clockwise from north and elevation in millidegrees at peak, azimuth −1 if undefined |
| 27 | Illuminated disk fraction at peak, rounded to the nearest part per thousand |
| 28–30 | Topocentric Moon–satellite separation in millidegrees at start, peak and end |

Require the seven-integer completion line. Status 0 confirms results, 2 means
empty and 1 invalidates all rows. Discard incomplete runs.

### Standalone vector

Supply integer days since 2000-01-01 midnight (−36525 through 36525)
and milliseconds since midnight (0 through 86399999). The noon example
above prints `0 -291746836 -266658803 -75833190`. The leading zero
indicates success. The remaining numbers use the same axes and units
as columns 22–24. Invalid inputs return `1 0 0 0`.

## Geometry and independent validation

[Both images](moon.mjs) implement the longitude, latitude and horizontal
parallax series from [Vallado's moon.m](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/main/software/matlab/moon.m).
Range equals 6378.137 km divided by the sine of parallax. The [integrated
program](moonlight.mjs) subtracts the station position before calculating
angular separation with atan2 of cross-product length and dot product.
The illuminated fraction is (1 + cos i) / 2, where i is the angle at
the Moon between the observer and Sun. The [floating-point check](moonlight-reference.mjs)
instead solves the triangle from distances and compares directions in
local azimuth and elevation. It uses the existing [Vallado SGP4 reference](STATION.md).

The [vector test](moon-test.mjs) and [window test](moonlight-test.mjs) pin
two raw [NASA JPL Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html)
DE441 responses by SHA-256. Both request geometric Moon (301) positions
relative to the Earth center (500@399), ICRF, kilometres, UT. The raw
[37-day grid](horizons-moon.txt.gz) and [peak epochs](horizons-peaks.txt.gz)
are offline test fixtures. Neither image reads ephemeris data.
The [test rotation](moon-reference.mjs) uses [IAU 1976 precession](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/main/software/matlab/precess.m)
to express JPL positions in mean-of-date axes. We approximate ICRF as
J2000 and use the numerical UTC date in the truncated lunar series in
place of TDB. The station calculation uses UTC as UT1 and neglects the
small difference between mean-of-date and TEME axes.

This is a configurable avoidance rule. It does not predict scattered
sky brightness, lunar eclipses, atmospheric refraction or actual visual
detection. The synthetic satellite brightness assumptions and sampling
limits in the [brightness guide](MAGNITUDE.md) apply. Allow extra angular
margin for model error, especially near a threshold. Sampled maxima are
not guaranteed bounds for other dates.
