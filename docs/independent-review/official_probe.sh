#!/bin/sh
# Compile CelesTrak's unmodified SGP4.cpp and run the probe. Any g++ will do.
# In this repository's Docker image, from the repository root:
#   docker run --rm --network none -v "$PWD:/work:ro" --entrypoint sh skyforge-piet docs/independent-review/official_probe.sh
set -e
src=.work/independent-review/celestrak/AIAA-2006-6753/sgp4/cpp/SGP4/SGP4
here=docs/independent-review
g++ -w -O2 -I "$src" "$here/official_probe.cpp" "$src/SGP4.cpp" -o /tmp/official_probe
/tmp/official_probe < "$here/official_probe.input.txt"
