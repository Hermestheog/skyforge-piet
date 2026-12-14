# Road to SGP4

**Feature freeze, 2026-12-14.** The [RC1 inventory](RC1-AUDIT.md) defines the 1.0 scope. This historical roadmap does not authorize further features. Host UI integration is outside this candidate.

1. **Circular speed — implemented:** one input, integer sqrt, 574 checks,
   and an executable Earth/satellite illustration.
2. **Two-body tracker — implemented:** elliptic elements, time propagation,
   inertial position/velocity, rotating-Earth station geometry, range rate,
   Doppler and input-validation branches. See the executable PNG and tests.
3. **Tracking integration prerequisites:** independent published state-vector fixtures, a wider
   eccentricity/epoch test campaign, WGS-84 station geometry, UTC/Julian-date
   and sidereal-time conversion. Native TLE input is covered in step 7.
4. **Bounded SGP4 near-Earth — integrated signed-B* propagation implemented:** WGS-72 initialization,
   generalized Kepler solving, J3 long-period and J2 short-period corrections
   in [an executable PNG](../sgp4/epoch.png), verified against nine published
   epoch vectors. Domain limits and instructions are in [sgp4/README.md](../sgp4/README.md).
   A second [executable PNG](../sgp4/secular.png) adds higher-precision secular
   rates and nonzero-time propagation for **B*=0**, up to ±86400 seconds;
   [instructions](../sgp4/PROPAGATION.md) state its limits. The integrated
   [full PNG](../sgp4/full.png) adds variable atmosphere, signed B*, normal and
   simplified drag, and higher-order time terms. Its 636 cases include 104 direct
   original-B* published states; [instructions and numerical bounds](../sgp4/FULL.md)
   describe the accepted interface and range guards. Prior programs are preserved.
5. **Bounded deep-space SGP4:** a standalone epoch-angle PNG and
   256-case suite are saved in [the verified epoch foundation](../sgp4/DEEP-TIME.md).
   The [lunar-orientation component](../sgp4/LUNAR.md) now adds 361 cases and
   the six direction components needed by dscom. The [coefficient kernel](../sgp4/DSCOM.md)
   now computes all 24 periodic coefficients and common s/z terms, with 320 cases
   compared against pinned Vallado dscom. [Periodic corrections](../sgp4/DPPER.md)
   now cover the direct and low-inclination Lyddane paths. [dsinit](../sgp4/DSINIT.md)
   computes secular rates and initializes both resonance families. [dspace](../sgp4/DSPACE.md)
   integrates both families and nonresonant mean elements within 48 hours of
   epoch. The [integrated PNG](../sgp4/DEEP.md) connects mean-motion recovery,
   gravity rates, signed drag, resonance, periodic corrections and TEME
   conversion. The input bounds include a 200 km minimum initial perigee.
6. **Automatic method selection** in [unified.png](../sgp4/unified.png)
   uses WGS-72 recovered period and a Piet pointer to select one propagation
   path. The [common input format](../sgp4/UNIFIED.md) uses scaled TLE units
   and reports which method produced the TEME state.
7. **Native TLE input** in [tle.png](../sgp4/tle.png) validates the
   two checksums and catalog IDs, decodes the epoch and scaled elements
   and propagates the orbit. See [input examples and limits](../sgp4/TLE.md).
8. **[Native UTC and station tracking](../sgp4/STATION.md)** combines TLE
   parsing, millisecond propagation, WGS-84 look angles and Doppler in Piet.
9. **[Native satellite pass prediction](../sgp4/PASS.md)** searches a bounded
   window in Piet and refines the first sampled pass above an elevation mask.
10. **[Adaptive multi-pass prediction](../sgp4/SCHEDULE.md)** samples more
    often near the mask, emits refined passes and resumes the UTC scan.
11. **[Solar illumination and eclipses](../sgp4/ECLIPSE.md)** evaluates
    Vallado's Sun and conical shadow geometry in Piet, with adaptive
    contact prediction and station darkness at each returned instant.
12. **[Integrated optical passes](../sgp4/OPTICAL.md)** intersect geometric
    access, observer darkness and full satellite illumination in one loop.
13. **[Brightness prediction](../sgp4/MAGNITUDE.md)** estimates diffuse-sphere
    magnitude with extinction and refines brightness-limited observing windows in Piet.
14. **[Moon-aware windows](../sgp4/MOONLIGHT.md)** use lunar position, phase,
    elevation and angular separation with independent DE441 vector checks.
15. **SkyForge integration:** feed input to the Piet executable and display its
   output in a host UI. Orbital computation stays in the PNG.

The v0.2.0 release contains the two-body baseline. This development branch adds
an SGP4 epoch kernel, a bounded B*=0 propagator and verified integrated signed-B*
propagation. The deep-space image uses its own bounded input domain. Each propagator
matches nonzero-time reference vectors at explicit tolerances and rebuilds
identically for an unmodified interpreter. Both numeric and TLE inputs
are supported. The station image accepts UTC directly.
