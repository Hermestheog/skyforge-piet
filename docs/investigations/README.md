# TLE investigations

**Independent review completed in [PR #4](https://github.com/Hermestheog/skyforge-piet/pull/4).** See the [independent evidence](../independent-review/README.md) for fixture provenance, an additional checksum mismatch in a later dataset and the confirmed [upstream parser report](https://github.com/aholinch/sgp4/issues/10). The original investigations below retain their pinned inputs.

- [Issue #2](https://github.com/Hermestheog/skyforge-piet/issues/2) · [Verification fixture checksums](checksums/README.md) asks whether error-test records were meant to pass strict validation.
- [Issue #3](https://github.com/Hermestheog/skyforge-piet/issues/3) · [JavaScript catalog comparison](catalog-id/README.md) tests whether the parser compares the two input lines.

[Original evidence commit](https://github.com/Hermestheog/skyforge-piet/commit/ff5dc7c2e3066dc6cb2d00c0bb26a2ed1fa37776)

## Reproduce offline

Run from the repository root with Node 22 or later. No packages are required.

~~~sh
node docs/investigations/reproduce.mjs checksums
node docs/investigations/reproduce.mjs catalog-id
~~~

For the optional nine executable probes with unmodified 64-bit npiet 1.3h and PNG support, use the [repository Dockerfile](../../Dockerfile) from a POSIX shell.

~~~sh
docker build -t skyforge-piet:investigations .
docker run --rm --network none -v "$PWD:/work:ro" --entrypoint node skyforge-piet:investigations docs/investigations/reproduce.mjs all --npiet
~~~

The [runner](reproduce.mjs) checks the [vendored manifest](../../vendor/sgp4-reference/provenance.json), source hashes and executable digest. Node v24.16.0 produced the reference reports. The Docker probes used the Node 22 image and the unmodified [npiet source](../../vendor/npiet-1.3h.c). Report comparisons round noninteger diagnostics to seven decimal places for math-library variation. Raw inputs and npiet outputs are compared byte for byte. The optional recording flag only creates absent files.

Each folder contains the relevant verbatim rows in `original.tle` with original CRLF and time-range suffixes, a `report.json` with calculated controls and a separate `npiet.json` with exact input and output streams. File row numbers and TLE columns are one-based. Only the first 69 characters belong to a TLE line. The full [dataset](../../vendor/sgp4-reference/SGP4-VER.TLE), [parser](../../vendor/sgp4-reference/sgp4.js), [prior numerical report](../../sgp4/tle-test-results.json) and [CI logs](../../logs/runs/2026-12-13T15-10-34-177Z/) remain in their original paths. The [cross-source snapshot](checksums/cross-source.json) records a separate read-only comparison. It is outside the offline replay.
