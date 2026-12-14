# Deep-space integration from epoch

[dspace.png](dspace.png) executes the epoch, lunar, dscom and dsinit calculations,
then applies secular rates and evaluates Vallado's resonance integrator. The
image is a standard Piet program. All input-dependent arithmetic runs in npiet.

Each invocation starts from epoch. It takes up to four signed 720-minute steps
and evaluates the remaining fraction, for a maximum span of two days either
way. The four stages are unrolled into the PNG. A fractional step affects the
requested result while the saved integrator state stays at the last complete
step. A fresh invocation restarts from epoch, so no external state is needed.

## Running the image

With the unmodified 64-bit npiet interpreter, run from the repository root.

~~~sh
npiet -q -w -uu -cs 1 sgp4/dspace.png < examples/dspace-half-day.txt
node sgp4/dspace-test.mjs
~~~

Or use the Docker image built in the README.

~~~sh
docker run --rm -i --network none -v "$PWD:/work:ro" skyforge-piet -q -w -uu -cs 1 sgp4/dspace.png < examples/dspace-half-day.txt
~~~

## Input contract

The first eleven signed 32-bit integers follow [dsinit](DSINIT.md) with the
eccentricity and motion bounds below. The twelfth is elapsed time in seconds.
Provide canonical numeric tokens. The interpreter accepts numeric prefixes
and can wrap oversized tokens. Missing, unreadable and parsed out-of-range
values produce status 1 and eleven zeros.

| Position | Input | Inclusive encoded bounds |
|---|---|---|
| 1 | Day offset from JD 2451544.5 | −36525 to 36525 |
| 2 | Milliseconds after midnight | 0 to 86399999 |
| 3 | Eccentricity ×1e8 | 0 to 90000000 |
| 4 | Argument of perigee in radians ×1e8 | 0 to 628318530 |
| 5 | Inclination in radians ×1e8 | 0 to 314159265 |
| 6 | Ascending node in radians ×1e8 | 0 to 628318530 |
| 7 | Recovered motion n in rad/min ×1e10 | 10000000 to 280000000 |
| 8 | Mean anomaly in radians ×1e8 | 0 to 628318530 |
| 9–11 | mdot minus n, argpdot, nodedot in rad/min ×1e13 | −2000000000 to 2000000000 each |
| 12 | Elapsed seconds | −172800 to 172800 |

The caller supplies recovered motion and the three upstream gravity rates.
The image advances the three angles linearly with those rates before applying
dspace. It assumes tc = t. Drag adjustments, dpper corrections and conversion
to Cartesian position and velocity remain outside this component.

## Output

~~~text
status irez em inclm argpm nodem mm nm dndt atime xli xni
~~~

| Fields | Divide by | Meaning |
|---|---:|---|
| status | 1 | 0 on success |
| irez | 1 | 0 nonresonant, 1 synchronous, 2 half-day |
| em | 1e8 | Updated eccentricity |
| inclm, argpm, nodem, mm | 1e8 | Inclination, perigee argument, node and mean anomaly in radians |
| nm, dndt | 1e14 | Motion and change from recovered motion in rad/min |
| atime | 1 | Signed complete-step time in minutes |
| xli | 1e8 | Resonant longitude at atime in radians |
| xni | 1e14 | Integrator motion at atime in rad/min |

Read outputs with signed 64-bit storage. Angles follow the raw dspace
convention and can lie outside a single revolution. Nonresonant results have
zero dndt, atime, xli and xni. The example asks for one second before −2160
minutes and therefore retains a signed atime of −2160.

## Independent comparison

The test checks pinned file hashes and calls Vallado's WGS-72 gstime, dscom,
dsinit and dspace in a separate VM on quantized inputs. It imports no production
emitters. The reference uses fresh state at each time. Test cases span both
directions, exact step boundaries and neighboring seconds, all three resonance
classes, seeded inputs, verification-file elements and all twelve input guards.

The class and complete-step time must match exactly. Absolute limits are
1e-7 for eccentricity and inclination, 2e-7 radians for perigee and node,
5e-7 radians for mean anomaly, 3e-7 radians for resonant longitude and
2e-11 rad/min for all three motion fields. These are component tolerances.
No propagated Cartesian accuracy claim follows from these tests.

Sidereal time is recovered from the epoch calculation's microsecond register
at scale 1e11. The image reduces the starting longitude and current sidereal
angle before converting to scale 1e8. Raw-angle tests cover both resonance
families near the wrap. Finite precision can still select adjacent revolutions
arbitrarily close to a discontinuity. The test limits describe sampled cases.

## Measured results

The [case report](dspace-test-results.json) records 202 Vallado comparisons
and 48 invalid inputs. All passed. Resonance class and complete-step time
matched exactly. Maximum absolute errors were below 8.281e-8 rad for angles,
1.018e-8 for eccentricity and 8.755e-13 rad/min for motion fields.
The [example output](../examples/dspace-half-day.expected.txt) matches the
corresponding half-day case in the report.
