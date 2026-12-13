# Independent review of the two reference findings

Reviewer: Claude, 13 December 2026. Reviews issues
[#2](https://github.com/Hermestheog/skyforge-piet/issues/2) and
[#3](https://github.com/Hermestheog/skyforge-piet/issues/3) as recorded by Astra
in [docs/investigations](../investigations/README.md) (commits ff5dc7c, 272d031).
Upstream files were downloaded again rather than taken from `vendor/`, and the
scripts here share no code with Astra's runner. No implementation, vendor or
Astra file was changed, and nothing was submitted upstream during the review.

| Finding | Verdict | What it is |
|---|---|---|
| #2 Five wrong checksum digits in records 33333–33335 | **Partially confirmed** | The five mismatches are real. They are leftover digits in deliberately altered error-test records, not a defect in SGP4, in a parser or in our code. |
| #3 JavaScript parser accepts mismatched catalog IDs | **Confirmed** | A genuine upstream bug in `aholinch/sgp4`, present in every revision of the JavaScript file. A second bug in the same error path also affects ordinary short lines. |

| Possible explanation | #2 checksums | #3 catalog ID |
|---|---|---|
| Genuine upstream defect | Only as fixture housekeeping | **Yes** |
| Intentionally malformed input | **Orbital elements yes**, checksum digits apparently not | No, the inputs are ours |
| Specification ambiguity | No. Tested and excluded | No. The specification is explicit |
| Version-specific | Added between Rev 1 and Rev 2 of the paper | No. Same in all five revisions checked |
| Wrong assumption in our code | No | No |

## Finding #2: checksums

**The rule.** [CelesTrak's format description](https://celestrak.org/columns/v04n03/)
adds the digits in columns 1–68, counts each minus sign as 1 and everything else
as 0, and stores the last digit of the sum in column 69.

**The arithmetic is right.** Rows 100, 101, 103, 106 and 107 store 4, 8, 9, 0 and 1.
The rule gives 2, 0, 6, 3 and 7. The other 61 lines pass.

**It is not a convention problem.** CelesTrak documents a real historical dispute in
which [NASA counted a plus sign, even an unprinted one, as 2](https://celestrak.org/NORAD/documentation/checksum.php).
That cannot explain these rows. They contain no plus sign, and an unprinted one
can only shift the sum by an even amount, while rows 103 and 106 are off by an odd
amount. Of nine plus/minus weightings tried, the standard rule fails the fewest
lines (5), and the others fail 8 to 34.

**Where the digits came from.** Each record is an earlier record with a new ID and
one or two altered elements. All six checksum digits were carried over unchanged:

| Record | Copied from | Changed besides the ID | Line 1 sum | Line 2 sum |
|---|---|---|---|---|
| 33333 | 28872 (row 86) | eccentricity, mean motion | 154 → 142 | 228 → 190 |
| 33334 | 26975 (row 65) | mean motion | 149 → 136 | 231 → 181 |
| 33335 | 28626 (row 82) | eccentricity | 130 → 123 | 181 → 167 |

The digit was correct for the source line in all six cases. This also explains why
row 104 passes: its sum fell by exactly 50, so the old digit is still right by
coincidence. That line is not evidence of care with checksums.

**Was it deliberate?** The altered elements were. The file's own comments say the
records check SGP4 error codes 4, 2 and 3. The stale digits appear to be an
oversight with no test purpose:

- Vallado's C++ from CelesTrak, compiled unmodified, gives identical results
  with the published and the corrected digits. It never reads the checksum.
- SGP4 has no error code for a bad checksum.
- It happened again. The current CelesTrak `datalib` copy has a **sixth** failure at
  row 112, where the ephemeris type of record 20413 was changed from 0 to 4 and the
  digit was kept. Astra compared only the six known strings, so did not report it.

The author's intent remains an inference. `python-sgp4` already lists these
records as [expected checksum errors](https://github.com/brandon-rhodes/python-sgp4/blob/8e234f81a93b226689a8b67d80a4f1a82be7439b/sgp4/tests.py#L253-L257).

**Origin.** `aholinch/sgp4` did not introduce this. Its file is byte-identical to the
one in CelesTrak's `AIAA-2006-6753.zip`, dated 2012. The records are absent from the
original paper and Rev 1, and present in Rev 2 and Rev 3.

**Effect on Piet.** Rejecting the originals is correct. Any strict reader must
repair or skip them to use the published vectors, and our suite's labelled repair of
33335 is a sound way to do it.

## Finding #3: catalog ID comparison

**The rule.** The same CelesTrak page says that for a valid set, fields 1.2 and 2.2
"must be identical". The "Data Formats" section of the AIAA paper (Rev 3) also advises checking for
matching satellite numbers.

**The cause.** `sgp4.js` lines 2474 and 2476 both read `line1.substring(2,7)`, so the
check compares line 1 with itself. The Java version of the same project reads
`line2` ([TLE.java line 270](https://github.com/aholinch/sgp4/blob/552cb1489a52c3023ae70cb6c7e239e84c5950fe/src/java/TLE.java#L270)),
which shows what was intended.

**How far it goes.** Pairing every line 1 with every line 2 in the dataset gives
1,054 mismatched pairs. None was reported, in any of the five pinned copies from
2018 to 2025 (four distinct contents).

**The consequence.** The orbit comes almost entirely from line 2 but the label comes
from line 1. Line 1 of 06251 with line 2 of 08195 gives a position within about 2 km
of 08195's, reported as satellite 6251. The official C++ also accepts the pair but
labels it 08195, so the two references name **opposite satellites** for one input.

**A second bug, and a correction to Astra's log.** `addParseError` at line 2672
uses `parseErrors` where it needs `this.parseErrors`. Astra's development log
says the resulting `ReferenceError` "belongs to the variant alone". It does not.
**Unmodified** upstream code throws it whenever either line is shorter than 68
characters. So the parser cannot report any error, and correcting only the
comparison would turn silent acceptance into a crash. Both need fixing together.

**How serious.** Moderate. Propagation of matched pairs is unaffected, so our
reference vectors remain valid. Not checking at all is common: the official C++ and
`satellite.js` do not, while `python-sgp4`'s Python reader and `dnwrnr/sgp4` do. The
case for a bug here is that this parser contains the check and it cannot work.

**Effect on Piet.** Our image rejected a change to each of the five ID columns while
checksums stayed valid, and accepted the controls. It also rejects `06251` paired
with ` 6251`. That is stricter than `dnwrnr/sgp4`, which compares numbers, but it
follows the word "identical" and is documented in [TLE.md](../../sgp4/TLE.md).

## Astra's evidence

Its runner and all nine npiet probes replayed successfully at 272d031. Its sums,
inputs, hashes and line references were correct. Two points need amending: the
`ReferenceError` statement above, and the missed sixth mismatch.

## Recommendation

1. **File #3** with `aholinch/sgp4`: [text](proposed-upstream-issues/aholinch-sgp4.md).
   Submitted after this review as [aholinch/sgp4#10](https://github.com/aholinch/sgp4/issues/10).
   Its CONTRIBUTING file declines pull requests, so send an issue only. The project
   may be inactive.
2. **#2 is optional.** If filed, it belongs with CelesTrak as a documentation request,
   not with `aholinch/sgp4`: [draft](proposed-upstream-issues/celestrak-sgp4-ver.md).

## Reproduce

Needs Python 3 and Node 22. `pdftotext` is optional. Run from the repository root.

```sh
python -I docs/independent-review/fetch_sources.py
python -I docs/independent-review/verify_checksums.py
node docs/independent-review/verify_catalog_id.mjs
docker build -t skyforge-piet .
docker run --rm --network none -v "$PWD:/work:ro" --entrypoint sh skyforge-piet docs/independent-review/official_probe.sh
docker run --rm --network none -v "$PWD:/work:ro" --entrypoint node skyforge-piet docs/independent-review/verify_piet.mjs
```

[sources.json](sources.json) lists every file with its pinned URL and SHA-256.
Downloads go to `.work/`, which Git ignores, because the papers are copyrighted.
Expected output is in [results](results/).

## Limits

- The Java, C#, `python-sgp4`, `dnwrnr/sgp4` and `satellite.js` readers were read, not run.
- The C++ tested is the copy in CelesTrak's 2006-6753 package. The newer GitHub
  version was only searched, and no ID comparison was found.
- The npiet probes used an image built earlier from this repository's Dockerfile.
- The full regression suite was not rerun, since no runtime file changed.
