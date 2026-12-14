# Bounded dscom coefficient kernel

Implement the pinned Vallado dscom solar/lunar two-pass computation in a separate
executable Piet image, reusing lunarOrientation. Runtime inputs and coefficients
must be computed by the PNG; JavaScript is assembly and independent testing only.
The user explicitly requests this component, reference comparisons, preserved logs,
completed commits and resolution of all findings. Full SDP4 remains later work.

Inputs, canonical signed-32-bit decimal integers:
1. days relative to JD2451544.5, [-36525,36525]
2. milliseconds since midnight [0,86399999]
3. eccentricity times 1e8 [0,99000000]
4. argument of perigee radians times 1e8 [0,628318530]
5. inclination radians times 1e8 [0,314159265]
6. ascending node radians times 1e8 [0,628318530]
7. recovered mean motion radians/minute times 1e10 [1000000,280000000]

No TLE conversion, mean-motion un-Kozai recovery or UTC conversion occurs in this
kernel. Native npiet integer-prefix behavior applies. Invalid parsed domain or
missing/unreadable input produces status 1 plus zeros; use harmless valid fallback
values so invalid values cannot cause division by zero on the error path.

Output: status, 24 periodic coefficients in reference order (solar then lunar),
solar ss1..ss7 and sz1,sz2,sz3,sz11..sz13,sz21..sz23,sz31..sz33, corresponding lunar
s1..s7 and z terms, then zmos,zmol. Coefficients and s1..s4 use scale 1e10;
s5..s7, z terms and phases use 1e8. Total 64 quantities plus status.

Predeclared absolute tolerances: coefficients 2e-6; s1..s4 5e-8;
s5..s7 5e-7; z terms 1e-5; phases circular 5e-8 radians. These cover this bounded
component, not propagated-state accuracy. Preserve these limits through debugging.
Compare directly with hash-verified pinned Vallado dscom without importing emitter
modules. Cover eccentricity/rate endpoints, equatorial/polar/retrograde inclinations,
angular seams, date bounds, seeded mixed cases and quantized reference TLEs.

Use Q8 geometry and Q10 small coefficients. Store wide s/z/coefficient registers
in split limbs. For mixed-scale products, reduce a Q8 factor into whole/remainder
parts before multiplying to keep signed-64-bit products bounded. Do not alter shared
emitters or interpreter. Preserve every existing PNG and prior regression suite.
