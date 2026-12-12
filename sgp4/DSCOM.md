# Bounded dscom lunar/solar coefficients in Piet

The executable dscom.png computes Vallado common deep-space coefficients from
an epoch and mean orbital elements. It includes both solar/lunar passes, all 24
periodic coefficients and the common s/z terms used by resonance initialization.
It reuses the epoch and lunar-orientation emitters. Every input-dependent
operation executes in standard Piet, using unmodified 64-bit npiet.

This is a bounded initialization component, not full SDP4 propagation. It does
not recover mean motion from TLE/Kozai elements, parse TLE text, convert UTC/UT1,
apply periodic corrections or integrate resonance. Supply recovered mean motion.

Seven input tokens in order:

| Field | Scale and inclusive bounds |
|---|---|
| days | integer days relative to JD2451544.5, -36525 to 36525 |
| milliseconds | since midnight, 0 to 86399999 |
| eccentricity | times 1e8, 0 to 99000000 |
| argument of perigee | radians times 1e8, 0 to 628318530 |
| inclination | radians times 1e8, 0 to 314159265 |
| ascending node | radians times 1e8, 0 to 628318530 |
| recovered mean motion | radians/minute times 1e10, 1000000 to 280000000 |

Use canonical signed-32-bit decimal integer tokens. Native npiet numeric-prefix
parsing and ignored extra tokens apply. Missing/unreadable input or parsed values
outside these bounds produce status 1 and 64 zeros. The error packet is not
strict lexical validation of arbitrary text or oversized integer tokens.

The output has 65 integers: status then these 64 named quantities in order:

~~~text
se2 se3 si2 si3 sl2 sl3 sl4 sgh2 sgh3 sgh4 sh2 sh3
ee2 e3 xi2 xi3 xl2 xl3 xl4 xgh2 xgh3 xgh4 xh2 xh3
ss1 ss2 ss3 ss4 ss5 ss6 ss7
sz1 sz2 sz3 sz11 sz12 sz13 sz21 sz22 sz23 sz31 sz32 sz33
s1 s2 s3 s4 s5 s6 s7
z1 z2 z3 z11 z12 z13 z21 z22 z23 z31 z32 z33
zmos zmol
~~~

All 24 coefficients, ss1..ss4 and s1..s4 use scale 1e10. Other quantities use
scale 1e8. Phases are normalized to [0,2π); other quantities retain their signs.
Zero initial offsets peo, pinco, plo, pgho, pho are implicit and not emitted.

Run from repository root:

~~~sh
npiet -q -w -uu -cs 1 sgp4/dscom.png < examples/dscom-j2000.txt
node sgp4/dscom-test.mjs
~~~

The expected 65-integer result is saved in
[dscom-j2000.expected.txt](../examples/dscom-j2000.expected.txt). It was obtained
by executing the example file in npiet and checked against the independent
reference-comparison report.

Or use the README Docker image:

~~~sh
docker run --rm --network none -v "$PWD:/work" --entrypoint node skyforge-piet sgp4/dscom-test.mjs
~~~

Validation compares every output directly against the hash-verified pinned
Vallado dscom implementation; the oracle imports no production emitter. Input
quantization is applied before reference comparison, including split-Julian-date
rounding to milliseconds. Reference TLEs outside this kernel's explicit domain
are listed in the report rather than silently treated as covered.

Predeclared absolute limits: coefficients 2e-6, s1..s4 5e-8, s5..s7 5e-7,
z terms 1e-5, and phases 5e-8 radians using circular distance. These are component
tolerances, not propagated position/velocity accuracy. Tests cover near-circular
and high-eccentricity orbits, both mean-motion endpoints, equatorial/polar/
retrograde inclinations, angle seams, epoch boundaries, seeded combinations,
reference TLEs and invalid/missing input in each field.

Wide registers use a distinct dscom_wide prefix so epoch storage cannot collide.
Mixed geometry/coefficient products split the Q8 factor into integer and remainder
parts before multiplication. Existing helper defaults and previous PNGs are retained.

Standalone comparison passes 320 cases (292 valid, 28 invalid),
including 22 reference TLE epochs. Independent review is complete and
its requested precision cases are included and passing. All fifteen suites and twelve identical image rebuilds passed in
[CI run 48921922368](https://github.com/Hermestheog/skyforge-piet/actions/runs/48921922368)
for source `894a1ca`. No findings are deferred. PNG SHA-256: 838bfc0133b68469e02309414faf5f327f0e6d7ed029eb538664efac3df86ea9.

| Output group | Maximum observed absolute error |
|---|---|
| coefficients | 0.000001029443863487245 |
| solar_s14 | 2.6125349827932354e-8 |
| solar_s57 | 9.287117708201009e-8 |
| solar_z | 0.0000024032349728031477 |
| lunar_s14 | 4.206076043011819e-9 |
| lunar_s57 | 1.265132545391623e-7 |
| lunar_z | 0.0000036169014099307617 |
| phases | 1.0942831529803245e-8 |

Arithmetic review: at minimum mean motion, |ss3| <= 0.029864797,
|ss2| < 0.106 and |ss1| <= 0.224. The latter exceeds signed-32-bit storage
when scaled by 1e10, so all common terms and coefficients use split limbs.
The largest nested mixed product reviewed (sl4) stays below 9.1e17; the
integer/remainder split avoids the unsafe direct product of large Q8 z terms
and Q10 s terms. Ordinary orientation/geometry registers remain within int32.
These range checks supplement the tests; no universal numerical-accuracy proof
or propagated-state claim is made.
