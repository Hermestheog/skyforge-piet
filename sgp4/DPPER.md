# Lunar and solar periodic corrections

[dpper.png](dpper.png) computes both dscom passes from the epoch elements,
then applies Vallado's improved-mode dpper with init=n and zero initial offsets.
All calculations run on the Piet stack. The caller supplies the mean state
at the evaluation time. This isolates periodic corrections from secular and
resonance propagation, which are still needed for full deep-space states.

Use canonical signed 32-bit integer tokens with native npiet numeric parsing.
The first seven follow [dscom](DSCOM.md) with tighter bounds here.

| Input in order | Integer encoding and inclusive range |
|---|---|
| Epoch days | Relative to JD 2451544.5, −36525 to 36525 |
| Epoch milliseconds | Since midnight, 0 to 86399999 |
| Epoch eccentricity | ×1e8, 0 to 90000000 |
| Epoch argument of perigee | radians ×1e8, 0 to 628318530 |
| Epoch inclination | radians ×1e8, 0 to 314159265 |
| Epoch ascending node | radians ×1e8, 0 to 628318530 |
| Recovered mean motion | radians/minute ×1e10, 10000000 to 280000000 |
| Elapsed seconds | −2592000 to 2592000 |
| Current mean eccentricity | ×1e8, 0 to 99000000 |
| Current mean inclination | radians ×1e8, 0 to 300000000 |
| Current node, argument of perigee, mean anomaly | three radians ×1e8, each 0 to 628318530 |

The seven outputs are status, branch (0 direct, 1 Lyddane), corrected
eccentricity, inclination, node, argument of perigee and mean anomaly.
Divide the five elements by 1e8. Angles are radians. Raw values preserve
Vallado's wrapping conventions. Negative corrected inclination and out-of-range
eccentricity are passed through for the later SGP4 checks.

Missing or unreadable tokens, range failures and unresolved directions give
1 followed by six zeros. The direct path requires |sin(corrected inclination)|
above 0.01. The Lyddane path requires the sum of absolute components of its
node vector in the original node frame to be at least approximately 1e-5.
The cutoff protects angular resolution near cancellation. Native npiet may
accept numeric prefixes or wrap oversized tokens.

~~~sh
npiet -q -w -uu -cs 1 sgp4/dpper.png < examples/dpper-j2000.txt
node sgp4/dpper-test.mjs
~~~

The branch is chosen using perturbed inclination, with the direct formula at
0.2 radians and above. In the original node frame the two Lyddane coordinates
are sin(i) + pinc cos(i) and ph. Taking atan2 there gives the nearest signed
node increment directly. Both coordinates are rescaled together for CORDIC.
Small inclinations retain extra digits through a cubic sine expansion.
The original node is retained in the longitude correction.

Tests call the pinned dscom and dpper functions independently. TLE cases hold
the supplied mean state at epoch values while varying the periodic time.
Other cases vary mean elements independently. The five outputs are compared
without an extra modulo reduction. Absolute limits are 2e-7 for eccentricity,
inclination and anomaly, 3e-6 radians for direct node and perigee, and 2e-4
radians for those angles in the low-inclination branch. Near singularities
small component errors can strongly affect the individual angles. These are
sampled component checks and give no propagated position guarantee.

Finite precision can change the selected raw revolution or branch for inputs
very close to a wrap or the 0.2-radian boundary. The suite includes adjacent
longitude inputs and tests both sides of the perturbed inclination threshold.

## Periodic corrections accepted on 2026-12-12

[CI run 49041900997](https://github.com/Hermestheog/skyforge-piet/actions/runs/49041900997)
passed all 16 suites and reproduced 13 executable images at 0abbdab.
The dpper report matches PNG SHA-256
721fc24068474af0fbe855dd5f3638430f722da91f1ce3fab570d113257e548c.
Vallado comparisons covered 100 direct and 109 Lyddane cases, including
105 TLE-derived inputs. Another 54 cases verified error packets.
Maximum observed angular errors were 2.920e-8 and 1.754e-6 radians respectively
(rounded up). The J2000 example returned


    0 0 10974545 31014690 41030435 22364737 49614454

Logs are preserved in logs/runs/2026-12-12T23-46-09-281Z/. Both review findings have regression tests.
