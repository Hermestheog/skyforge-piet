# Native two-line element input for SGP4

[tle.png](tle.png) reads two TLE lines and a signed elapsed time directly
from standard input. One image checks both lines, decodes the epoch and
orbital elements, chooses near-Earth or deep-space propagation, and computes
a TEME state. Only unmodified 64-bit npiet with PNG support is needed to run it.

## Try it

From the repository root on a POSIX shell, run

~~~sh
npiet -q -w -uu -cs 1 sgp4/tle.png < examples/tle-near.txt
npiet -q -w -uu -cs 1 sgp4/tle.png < examples/tle-deep.txt
~~~

With the Docker image from the [README](../README.md), use

~~~sh
docker run --rm -i --network none -v "$PWD:/work:ro" skyforge-piet -q -w -uu -cs 1 sgp4/tle.png < examples/tle-deep.txt
~~~

In PowerShell, use

~~~powershell
Get-Content examples/tle-near.txt | docker run --rm -i --network none --mount "type=bind,source=$PWD,target=/work,readonly" skyforge-piet -q -w -uu -cs 1 sgp4/tle.png
~~~

The [near-Earth example](../examples/tle-near.txt) propagates satellite 6251
forward two hours. Keep every space in the two 69-character lines.

~~~text
1 06251U 62025E   06176.82412014  .00008885  00000-0  12808-3 0  3985
2 06251  58.0579  54.0425 0030035 139.1568 221.1854 15.56387291  6774
7200
~~~

Its [output](../examples/tle-near.expected.txt) is

~~~text
0 1 -3935697 409110 5471335 -3374784 -6635212 -1942056
~~~

The [deep-space example](../examples/tle-deep.txt) propagates satellite 8195
forward one day. Its [output](../examples/tle-deep.expected.txt) is

~~~text
0 2 2890806 -15446438 948770 2654407 -2909345 4486436
~~~

The eight integers are `status method x y z vx vy vz`. Status 0 indicates
success. Method 1 is near-Earth and method 2 is deep space. Position is in
metres and velocity in millimetres per second, both in TEME. An input or
propagation error returns `1 0 0 0 0 0 0 0`.

## Accepted input

- Supply one ASCII pair per invocation. Both TLE lines must end with LF or
  CRLF. Omit the optional satellite name, byte-order mark, comments, trailing
  spaces beyond column 69 and verification-file time ranges.
- The third line is elapsed seconds from the TLE epoch. Use a canonical
  signed 32-bit integer. npiet's number reader accepts numeric prefixes
  and ignores additional tokens. Oversized tokens can wrap.
- The parser checks fixed separators, line numbers, matching five-character
  catalog fields, checksum digits, decimal columns, signs and numeric padding.
  Numeric catalog IDs may use leading spaces or zeros. An Alpha-5 prefix
  can be A through Z except I or O. Both ID fields must match byte for byte.
- Classification must be U, C or S. Ephemeris type must be 0 or blank.
  The international designator may be blank or five digits and a nonempty
  alphanumeric piece field with space padding. The derivative fields are
  checked for format. SGP4 uses B* for its drag calculation.
- Each checksum is independent. Digits in columns 1–68 contribute their
  values, minus signs contribute one and other permitted characters
  contribute zero. The sum modulo ten must match column 69. A checksum
  cannot catch every substitution or transposition.
- Years 57–99 map to 1957–1999 and 00–56 to 2000–2056. Day 000 is the
  previous December 31. The image checks leap-year bounds, rounds the
  fractional day to milliseconds and converts the date to days since
  JD 2451544.5. See [CelesTrak's TLE format and epoch guidance](https://celestrak.org/columns/v04n03/).
- Compact second derivative and B* fields may be all spaces for zero.
  Otherwise supply a sign or space, five mantissa digits, an exponent
  sign and one exponent digit. B* is rounded to units of 1e-9, with
  halfway magnitudes rounded up. The PNG checks the magnitude before
  storing the signed result.

The [unified numerical limits](UNIFIED.md#interface) apply after decoding.
The time span is ±24 hours for near-Earth and ±48 hours for deep space.
Deep space requires a computed initial perigee of at least 200 km.
The existing [numeric executable](unified.png) remains available.

## Implementation and verification

[The reader](tle.mjs) emits Piet in(char) instructions with EOF sentinels.
At either line ending a pointer can take a short path to consume the LF
after a CR. The [renderer](../tracking/render.mjs) expands these two
skip_cr operations. After parsing, scratch registers are discarded and
the same [unified assembler](unified.mjs) emits the method selector and
both propagation paths. The [assembly](tle-program.pietasm), [instruction
map](tle-instruction-map.json) and [build metadata](tle-build.json) accompany
the executable.

~~~sh
node sgp4/tle-build.mjs
node sgp4/tle-test.mjs
~~~

The test requires npiet on PATH. It verifies pinned reference hashes, runs
Vallado on each valid pair, and passes the raw text to the PNG. Blank
compact fields are spelled as explicit zero for the reference only because
the vendored JavaScript parser reads an empty exponent as NaN. The image
receives the original blank fields. Checksum and ID rejection tests are
independent of the reference parser, which does not enforce these checks.
The [report](tle-test-results.json) records the input packets, reference
vectors, errors, original malformed records and checksum repairs.

## Verification results

The suite passed 439 propagated states and 86 rejection cases in npiet.
Each propagated state was compared with Vallado using the full TLE epoch.
The 421 published cases were also compared with the published vectors
and matched all six integer outputs from the numeric unified PNG exactly.

| Method | Valid cases | Published subset | Maximum position error | Maximum velocity error |
|---|---:|---:|---:|---:|
| Near-Earth | 116 | 104 | 45.082 m | 56.396 mm/s |
| Deep space | 323 | 317 | 11.759 m | 5.015 mm/s |

Maxima are Euclidean norms rounded upward across both reference comparisons.
The limits are 100 m and 100 mm/s per vector. These results describe the
sampled orbits and times.

The original verification records 33333, 33334 and 33335 have stale checksums.
The image rejects all three originals. For 73 of the published comparisons,
the test supplies a labeled copy of 33335 with only its two checksum digits
corrected. The other 348 published comparisons use unchanged 69-column
records. The vendor files have not been edited.
