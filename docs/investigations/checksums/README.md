**Partially confirmed.** The [independent review](../../independent-review/README.md) reproduced all five mismatches and traced the digits to earlier records. The orbital changes were intentional. The reason the checksums were retained remains uncertain.

## Source snapshot

SkyForge Piet [052705ea8c27e99851cb9a355c50797fdfb91a5d](https://github.com/Hermestheog/skyforge-piet/commit/052705ea8c27e99851cb9a355c50797fdfb91a5d) on `codex/sgp4-near-earth` includes the reference [imported at 1ac873585b422cd2f1f67c70c06f1566ebecd995](https://github.com/Hermestheog/skyforge-piet/commit/1ac873585b422cd2f1f67c70c06f1566ebecd995). [Provenance](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/vendor/sgp4-reference/provenance.json) pins **aholinch/sgp4** commit `552cb1489a52c3023ae70cb6c7e239e84c5950fe`. The [AIAA 2006-6753 publication](https://celestrak.org/publications/AIAA/2006-6753/) provides background. The pinned Git objects identify the tested versions.

- [vendor/sgp4-reference/SGP4-VER.TLE, rows 99–107](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/vendor/sgp4-reference/SGP4-VER.TLE#L99-L107) matches [upstream data/SGP4-VER.TLE](https://github.com/aholinch/sgp4/blob/552cb1489a52c3023ae70cb6c7e239e84c5950fe/data/SGP4-VER.TLE#L99-L107). File SHA-256 `d246d1d9d768ace445a38a965713fa9ba52d80fd8a41a0502ff83d7acffe2881`. No separate dataset release is assumed.
- Cross-check at CelesTrak/fundamentals-of-astrodynamics `8605af60f2dd1ef40f10bae99d4a1255d8018d65` found the same six 69-column strings in [datalib](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/datalib/SGP4-VER.TLE#L99-L107) and [MATLAB](https://github.com/CelesTrak/fundamentals-of-astrodynamics/blob/8605af60f2dd1ef40f10bae99d4a1255d8018d65/software/matlab/SGP4/SGP4-VER.TLE#L99-L107). These copies may share ancestry. This comparison concerns those six strings only.

## Original inputs

[Unmodified rows](original.tle) preserve CRLF and the verification time fields. Below are their first 69 columns, the exact TLE inputs. No checksum has been changed.

```text
1 33333U 05037B   05333.02012661  .25992681  00000-0  24476-3 0  1534
2 33333  96.4736 157.9986 9950000 244.0492 110.6523  4.00004038 10708
1 33334U 78066F   06174.85818871  .00000620  00000-0  10000-3 0  6809
2 33334  68.4714 236.1303 5602877 123.7484 302.5767  0.00001000 67521
1 33335U 05008A   06176.46683397 -.00000205  00000-0  10000-3 0  2190
2 33335   0.0019 286.9433 0000004  13.7918  55.6504  1.00270176  4891
```

## Expected and observed

Under [CelesTrak's format specification, fields 1.14 and 2.10](https://celestrak.org/columns/v04n03/), sum the decimal digits in columns 1–68 and add one per minus sign. Other permitted characters contribute zero. Column 69 should equal the sum modulo 10. Ignore verification times, line endings and the checksum itself.

| File row | ID / line | Digits + minus signs | Expected | Stored |
|---|---|---:|---:|---:|
| 100 | 33333 / 1 | 140 + 2 = 142 | 2 | 4 |
| 101 | 33333 / 2 | 190 + 0 = 190 | 0 | 8 |
| 103 | 33334 / 1 | 134 + 2 = 136 | 6 | 9 |
| 104 | 33334 / 2 | 181 + 0 = 181 | 1 | 1 |
| 106 | 33335 / 1 | 120 + 3 = 123 | 3 | 0 |
| 107 | 33335 / 2 | 167 + 0 = 167 | 7 | 1 |

The scan found five mismatches among 66 data lines. Row 104 is a passing control. See [per-column contributions and derived copies](report.json).

## Reproduction

From the evidence checkout with Node 22 or later, run

```sh
node docs/investigations/reproduce.mjs checksums
```

For an independent check, read the pinned file as ASCII and recompute each row before consulting the report. The [runner](../reproduce.mjs) verifies source hashes and compares regenerated results with the saved evidence. Add `--npiet` with 64-bit npiet 1.3h on PATH for the [four PNG probes](npiet.json).

All three originals returned the generic rejection packet `1 0 0 0 0 0 0 0`. Changing only both checksum digits on 33335 gave `0 2 42081344 -2649185 817 193184 3068623 438` at epoch. The prior 73 checksum-repaired 33335 cases matched the numeric unified PNG exactly. Maximum Euclidean differences against published states were below 4.264 m and 5.008 mm/s. These values describe the repaired inputs only.

## Competing explanations and limits

Rows 99, 102 and 105 describe propagation error cases. The pairs resemble 28872, 26975 and 28626 respectively. Both stored checksum digits in each pair match those earlier records despite edits to IDs and orbital fields. This is consistent with retained digits during fixture construction. Intentional malformed inputs or a verification reader that ignores checksums are also plausible. Check the historical fixture generator and intended test contract before recommending changes.

The rejection packet cannot identify a failed check. 33333 and 33334 also exceed this propagator's element bounds. The column arithmetic establishes the mismatches independently. It cannot establish author intent, an error in the SGP4 equations, or a requirement to edit historical fixtures.

[Checksum implementation](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle.mjs#L31-L36) · [Original-pair rejection and repair tests](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle-test.mjs#L13-L43) · [Numerical and rejection assertions](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle-test.mjs#L81-L99) · [Published vectors](https://github.com/aholinch/sgp4/blob/552cb1489a52c3023ae70cb6c7e239e84c5950fe/data/tcppver.out).

[Development log](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/docs/DEVELOPMENT-LOG.md#L1006-L1057) · [Piet implementation commit](https://github.com/Hermestheog/skyforge-piet/commit/b800e906717485d0e04f2658bd99eb70d2972a2a) · [TLE report](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle-test-results.json) · [Prior 21-suite CI run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49125879000).
