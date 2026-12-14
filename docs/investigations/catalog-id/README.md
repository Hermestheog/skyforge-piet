**Confirmed.** The [independent review](../../independent-review/README.md) also reproduced the error-reporting exception with short lines in the unmodified parser. See [upstream issue 10](https://github.com/aholinch/sgp4/issues/10).

## Source snapshot

SkyForge Piet [052705ea8c27e99851cb9a355c50797fdfb91a5d](https://github.com/Hermestheog/skyforge-piet/commit/052705ea8c27e99851cb9a355c50797fdfb91a5d) on `codex/sgp4-near-earth` includes the reference [imported at 1ac873585b422cd2f1f67c70c06f1566ebecd995](https://github.com/Hermestheog/skyforge-piet/commit/1ac873585b422cd2f1f67c70c06f1566ebecd995). [Provenance](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/vendor/sgp4-reference/provenance.json) pins **aholinch/sgp4** commit `552cb1489a52c3023ae70cb6c7e239e84c5950fe`. The [AIAA 2006-6753 publication](https://celestrak.org/publications/AIAA/2006-6753/) provides background. The pinned Git objects identify the tested versions.

- [vendor/sgp4-reference/sgp4.js, TLE.parseLines](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/vendor/sgp4-reference/sgp4.js#L2432-L2482) matches [upstream src/js/sgp4.js](https://github.com/aholinch/sgp4/blob/552cb1489a52c3023ae70cb6c7e239e84c5950fe/src/js/sgp4.js#L2432-L2482). SHA-256 `279c51b8c24a0e241b19416f512bdafd7bf08c029a404ea0bee1615a00ad6416`. The [header](https://github.com/aholinch/sgp4/blob/552cb1489a52c3023ae70cb6c7e239e84c5950fe/src/js/sgp4.js#L10-L18) cites SGP4.h version 2016-03-09. It does not establish an independent JavaScript parser release.
- [Original input rows 10–11 and 13–14](https://github.com/aholinch/sgp4/blob/552cb1489a52c3023ae70cb6c7e239e84c5950fe/data/SGP4-VER.TLE#L10-L14) are in [vendor/sgp4-reference/SGP4-VER.TLE](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/vendor/sgp4-reference/SGP4-VER.TLE#L10-L14). SHA-256 `d246d1d9d768ace445a38a965713fa9ba52d80fd8a41a0502ff83d7acffe2881`.

## Original inputs and controlled mismatch

[Unmodified rows](original.tle) include verification times and CRLF. The original 69-column records are

```text
1 06251U 62025E   06176.82412014  .00008885  00000-0  12808-3 0  3985
2 06251  58.0579  54.0425 0030035 139.1568 221.1854 15.56387291  6774
1 08195U 75081A   06176.33215444  .00000099  00000-0  11873-3 0   813
2 08195  64.1586 279.0717 6877146 264.7651  20.2257  2.00491383225656
```

Use each pair as a positive control. Then combine row 10 with row 14 and row 13 with row 11. Each individual line remains untouched. Neither mixed pair occurs in the dataset. For a third, isolated test, keep row 10 and use this **derived** second line. Only the last ID digit and checksum differ from row 11.

```text
2 06252  58.0579  54.0425 0030035 139.1568 221.1854 15.56387291  6775
```

## Expected and observed

[CelesTrak's specification](https://celestrak.org/columns/v04n03/) requires fields 1.2 and 2.2, columns 3–7, to identify the same object. A parser enforcing this rule should report a mismatch before callers use the combined elements. Per-line checksums cannot establish that relationship. In the derived record, increasing the ID digit by one changes the sum from 204 to 205 and the checksum from 4 to 5. Both lines now pass their own checksums.

At lines 2474 and 2476 both operands come from `line1.substring(2,7).trim()`. The comparison is therefore x ≠ x for identical strings. The mismatch diagnostic at 2478 cannot fire for these inputs.

| Input IDs | Expected | getParseErrors() | Reported ID | SGP4 error |
|---|---|---|---|---:|
| 06251 / 06251 | accept | null | 6251 | 0 |
| 08195 / 08195 | accept | null | 8195 | 0 |
| 06251 / 08195 | flag | null | 6251 | 0 |
| 08195 / 06251 | flag | null | 8195 | 0 |
| 06251 / 06252 | flag | null | 6251 | 0 |

The unchanged parser silently accepted all three mismatches. The last case produced an epoch position of approximately (3988.310, 5498.967, 0.901) km. A finite vector does not validate object identity. The [report](report.json) includes exact inputs, checksum calculations, elapsed seconds, positions and velocities. The [npiet controls](npiet.json) accepted both matching pairs and returned `1 0 0 0 0 0 0 0` for each mismatch.

## Reproduction

From the evidence checkout with Node 22 or later, run

```sh
node docs/investigations/reproduce.mjs catalog-id
```

The [runner](../reproduce.mjs) verifies hashes and loads the untouched JavaScript with Node's VM. To reproduce independently, instantiate `new TLE(row10.slice(0,69), row14.slice(0,69))`, inspect `getParseErrors()` and `getObjectID()`, then call `getRV(0)`. Add `--npiet` to the command for the separate Piet checks.

## Competing explanations and limits

The port describes optimistic parsing, so callers may be expected to validate inputs separately. The explicit mismatch check suggests a diagnostic was intended. Leading-zero normalization happens after comparison and cannot explain these distinct numeric IDs. Please check caller contracts, other revisions and whether reporting or rejection is the intended behavior.

A **separate in-memory diagnostic** replacing only the second line lookup with `line2` raised `ReferenceError: parseErrors is not defined` on the derived mismatch. [addParseError](https://github.com/aholinch/sgp4/blob/552cb1489a52c3023ae70cb6c7e239e84c5950fe/src/js/sgp4.js#L2672-L2683) uses an unqualified variable and calls `length()` on a string. Only the ReferenceError was observed. Environment-specific globals could affect this path. No change was written to the vendor file. This finding is limited to the pinned JavaScript port and says nothing about other implementations or the orbital equations.

[Piet ID comparison](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle.mjs#L50-L55) · [Rechecked mismatch fixture](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle-test.mjs#L64-L68) · [Rejection assertions](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle-test.mjs#L94-L99).

[Development log](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/docs/DEVELOPMENT-LOG.md#L1006-L1057) · [Piet implementation commit](https://github.com/Hermestheog/skyforge-piet/commit/b800e906717485d0e04f2658bd99eb70d2972a2a) · [TLE report](https://github.com/Hermestheog/skyforge-piet/blob/052705ea8c27e99851cb9a355c50797fdfb91a5d/sgp4/tle-test-results.json) · [Prior 21-suite CI run](https://github.com/Hermestheog/skyforge-piet/actions/runs/49125879000).
