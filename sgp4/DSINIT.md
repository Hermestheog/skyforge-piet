# Deep-space secular rates and resonance initialization

[dsinit.png](dsinit.png) runs at the epoch with t and tc equal to zero. It
computes the epoch angles, lunar orientation and both dscom passes internally.
It then selects the resonance class, computes the secular rates and harmonic
coefficients, and seeds Vallado's resonance integrator. Integration over time
belongs to dspace. This component alone cannot return a satellite state vector.

Run from the repository root with unmodified 64-bit npiet.

~~~sh
npiet -q -w -uu -cs 1 sgp4/dsinit.png < examples/dsinit-j2000.txt
node sgp4/dsinit-test.mjs
~~~

The Docker image built in the README also runs the standalone suite.

~~~sh
docker run --rm --network none -v "$PWD:/work" --entrypoint node skyforge-piet sgp4/dsinit-test.mjs
~~~

## Inputs

Use eleven canonical signed 32-bit integer tokens. The first seven match
[dscom](DSCOM.md). Each scale multiplies the physical value before rounding.

| Position | Quantity | Scale | Inclusive integer bounds |
|---|---|---:|---|
| 1 | Days relative to JD 2451544.5 | 1 | −36525 to 36525 |
| 2 | Milliseconds after midnight | 1 | 0 to 86399999 |
| 3 | Eccentricity | 1e8 | 0 to 99000000 |
| 4 | Argument of perigee, rad | 1e8 | 0 to 628318530 |
| 5 | Inclination, rad | 1e8 | 0 to 314159265 |
| 6 | Ascending node, rad | 1e8 | 0 to 628318530 |
| 7 | Recovered mean motion n, rad/min | 1e10 | 1000000 to 280000000 |
| 8 | Mean anomaly, rad | 1e8 | 0 to 628318530 |
| 9 | mdot minus n, rad/min | 1e13 | −2000000000 to 2000000000 |
| 10 | argpdot, rad/min | 1e13 | −2000000000 to 2000000000 |
| 11 | nodedot, rad/min | 1e13 | −2000000000 to 2000000000 |

The caller supplies recovered motion and the three upstream gravity-rate
inputs. Sending mdot as an offset keeps its small difference from n precise.
The synchronous formula combines argpdot and nodedot inside the image.
No host code computes the dsinit terms. The example uses synthetic rates.
Native npiet numeric prefixes and ignored trailing tokens apply. Missing,
unreadable or parsed out-of-range inputs return 1 followed by 26 zeros.

## Outputs

A successful run prints status 0 followed by the following fields, in order.

~~~text
irez dedt didt dmdt dnodt domdt
del1 del2 del3
d2201 d2211 d3210 d3222 d4410 d4422 d5220 d5232 d5421 d5433
xlamo xfact xli xni atime dndt nm
~~~

| Fields | Divide by | Meaning |
|---|---:|---|
| irez | 1 | 0 nonresonant, 1 synchronous, 2 half-day |
| dedt through domdt | 1e14 | Eccentricity/min and angular rates in rad/min |
| del1 through d5433 | 1e18 | Synchronous and half-day harmonics, rad/min² |
| xlamo and xli | 1e8 | Resonance phase and initial longitude in radians |
| xfact | 1e14 | Resonance frequency offset, rad/min |
| xni, dndt and nm | 1e10 | Integrator motion, motion change and mean motion in rad/min |
| atime | 1 | Integrator time in minutes, initially zero |

Results can exceed signed 32-bit range. Use a 64-bit consumer. Inactive
harmonic families are zero. Nonresonant xlamo, xfact, xli and xni start at
zero. At the epoch dndt and atime are zero and nm equals recovered motion.

## Numerical checks

The independent test verifies the pinned vendor hashes and calls the original
WGS-72 gstime, dscom and dsinit equations on the same quantized inputs.
TLE epochs retain split Julian dates through millisecond rounding. The report
records excluded records and all compared fields. Synthetic cases exercise
open synchronous and closed half-day motion bounds, eccentricities at 0.5,
0.65, 0.7 and 0.715, the three-degree inclination cutoffs, and seeded inputs.

The test requires exact resonance classification. Absolute tolerances are
3e-11 for secular rates, 5e-15 for harmonic coefficients, 1e-7 radians for
circular phases, 8e-11 for xfact and 1e-15 for motion and epoch seeds.
The bounds describe these comparisons. They do not establish propagated
position accuracy or prove an error bound throughout the input domain.

The image determines the inverse semimajor axis by a bitwise cube root of
the squared WGS-72 motion ratio. It evaluates piecewise eccentricity
polynomials by Horner's method. Split limbs protect wide register values from
npiet's 32-bit roll temporary. Nonresonant cases use a safe internal motion
for the inactive harmonic arithmetic and mask its results before output.

### Near-equatorial precision

The two node contributions divide by sin(i) outside the suppressed band.
The image recomputes their geometry at scale 1e9, taking beta directly from
the encoded eccentricity. Writing X = a1 a5 + a3 a6 and Y = a2 a5 + a4 a6
in Vallado's notation, z21 + z23 becomes

    6 [ Y + e² ((5 sin²(arg) − 1) Y + 5 sin(arg) cos(arg) X) ]

This removes the common perigee rotation from the two dot products. The solar
rotation retains the squared norm of its rounded constants. The node rate
is exactly zero outside the inclination band. Secular perigee uses the same
high-precision node rate and inclination cosine.

## Validation results

[CI run 49044736562](https://github.com/Hermestheog/skyforge-piet/actions/runs/49044736562)
passed all 248 cases, including 22 TLE-derived examples. The [full report](dsinit-test-results.json)
contains the inputs, reference values, field scales and measured errors.
The [J2000 output](../examples/dsinit-j2000.expected.txt) matches direct npiet execution.

| Group | Largest observed absolute error, rounded up | Limit |
|---|---:|---:|
| Five secular rates | 1.387e-11 | 3e-11 |
| Thirteen harmonic coefficients | 3.556e-16 | 5e-15 |
| Resonance angles | 4.374e-8 | 1e-7 |
| Frequency offset | 2.386e-12 | 8e-11 |

All 204 valid inputs matched the reference resonance class. The other 44
inputs checked each field for missing, unreadable and out-of-range values.
