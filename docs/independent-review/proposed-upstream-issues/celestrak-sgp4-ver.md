<!-- DRAFT. Not submitted, and optional. Target: https://github.com/CelesTrak/fundamentals-of-astrodynamics/issues
     Searched issue titles 2026-12-13: no existing report. Issue #183 concerns the type 4 record but not its checksum. -->

# Six lines in SGP4-VER.TLE have out-of-date checksums. Could a comment say so, or could they be updated?

This is a small documentation request. The SGP4 code is unaffected because it doesn't read the checksum.

In `datalib/SGP4-VER.TLE` at 8605af6, six lines fail the modulo-10 checksum. They look like copies of earlier records that were edited to exercise error handling while keeping the original digit.

| Row | Record | Copied from | Stored | Computed |
|---:|---|---|---:|---:|
| 100 | 33333 line 1 | 28872 | 4 | 2 |
| 101 | 33333 line 2 | 28872 | 8 | 0 |
| 103 | 33334 line 1 | 26975 | 9 | 6 |
| 106 | 33335 line 1 | 28626 | 0 | 3 |
| 107 | 33335 line 2 | 28626 | 1 | 7 |
| 112 | 20413 line 1, type 4 | 20413 | 1 | 5 |

The first five are also in `software/matlab/SGP4/SGP4-VER.TLE` and in the AIAA 2006-6753 download.

## Why it matters

Readers that validate checksums reject these records before reaching the error conditions they are meant to test. Users then have to work out whether the bad checksum is part of the test.

## Reproduce

```python
for n, s in enumerate(open('datalib/SGP4-VER.TLE'), 1):
    if s[:2] in ('1 ', '2 '):
        c = sum(int(x) if x.isdigit() else x == '-' for x in s[:68]) % 10
        if c != int(s[68]):
            print(n, s[2:7], 'stored', s[68], 'computed', c)
```

## Suggestion

Either would help:

- Add a comment line saying the checksums in these records are intentionally not valid, if that is the case.
- Replace the six digits with the computed values. The results should not change. I compiled the C++ from the AIAA 2006-6753 package and the output for 33333, 33334 and 33335 was the same with either set of digits. I did not run the type 4 record.
