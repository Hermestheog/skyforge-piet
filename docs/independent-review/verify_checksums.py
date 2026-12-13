"""Independent check of the TLE checksum finding. Python 3 standard library only.

    python -I docs/independent-review/fetch_sources.py
    python -I docs/independent-review/verify_checksums.py

Shares no code with docs/investigations/reproduce.mjs.
"""
import itertools, pathlib, re, shutil, subprocess

here = pathlib.Path(__file__).resolve().parent
root = here.parents[1]
src = root / '.work' / 'independent-review'


def total(text, plus=0, minus=1):
    return sum(ord(c) - 48 if '0' <= c <= '9' else minus if c == '-' else plus if c == '+' else 0
               for c in text)


def tle_rows(path):
    """(file row, first 69 characters) for every element line. Suffixes are ignored."""
    text = path.read_bytes().decode('latin-1')
    return [(i, s[:69]) for i, s in enumerate(re.split(r'\r\n|\n', text), 1)
            if re.match(r'[12] [ 0-9A-Z]{5}', s)]


def failures(rows, **rule):
    return [(i, s) for i, s in rows if total(s[:68], **rule) % 10 != int(s[68])]


print('1. Every published copy of SGP4-VER.TLE')
copies = ['celestrak/AIAA-2006-6753/sgp4/cpp/testsgp4/TestSGP4/SGP4-VER.TLE',
          'celestrak/AIAA-2006-6753/sgp4/mat/SGP4-VER.TLE',
          'fundamentals/datalib/SGP4-VER.TLE', 'fundamentals/software/matlab/SGP4/SGP4-VER.TLE',
          'fundamentals/software/misc/pascal/SGP4-VER.TLE', 'aholinch/SGP4-VER.TLE',
          'python-sgp4/sgp4/SGP4-VER.TLE', 'dnwrnr/SGP4-VER.TLE']
for name in copies:
    rows = tle_rows(src / name)
    print(f'   {len(rows)} lines, failing rows {[i for i, _ in failures(rows)]}  {name}')
original = src / copies[0]
vendored = root / 'vendor' / 'sgp4-reference' / 'SGP4-VER.TLE'
assert vendored.read_bytes() == original.read_bytes()
print('   vendor/sgp4-reference/SGP4-VER.TLE is byte-identical to the CelesTrak 2012 package copy')

rows = tle_rows(original)
bad = failures(rows)
assert [i for i, _ in bad] == [100, 101, 103, 106, 107] and len(rows) == 66
print('\n2. Arithmetic (digits + minus signs over columns 1-68)')
for i, s in rows:
    if i >= 100 and i <= 107:
        body = s[:68]
        digits = total(body, minus=0)
        print(f'   row {i} {s[2:7]} line {s[0]}: {digits} + {body.count("-")} = {total(body)}'
              f' -> {total(body) % 10}, stored {s[68]}{"" if total(body) % 10 == int(s[68]) else "  MISMATCH"}')

print('\n3. Could another checksum convention explain it? Failing lines out of 66 per rule')
for plus, minus in itertools.product((0, 1, 2), (0, 1, 2)):
    print(f'   plus={plus} minus={minus}: {len(failures(rows, plus=plus, minus=minus))}')
print('   plus signs inside the five failing lines:', sum(s[:68].count('+') for _, s in bad))


# NASA's 1988 explanation gave an *unprinted* plus a value of two. Any number of those
# only adds an even amount, so an odd residue cannot be explained by it.
def residue(s):
    return (int(s[68]) - total(s[:68])) % 10


print('   stored minus computed, mod 10:', {i: residue(s) for i, s in bad}, '(odd = not explainable by implied plus signs)')

print('\n4. Provenance: which earlier record has the same line 1 columns 8-68?')


def edits(a, b):
    spans = []
    for k, (x, y) in enumerate(zip(a, b), 1):
        if x != y:
            if spans and spans[-1][1] == k - 1:
                spans[-1][1] = k
            else:
                spans.append([k, k])
    return [(f'col {p}-{q}', a[p - 1:q], b[p - 1:q]) for p, q in spans]


def derive(rows, at):
    pos = [i for i, _ in rows].index(at)
    ones = [(i, s) for i, s in rows[:pos] if s[0] == '1']
    new = rows[pos][1], rows[pos + 1][1]
    # Ignore catalog number, ephemeris type and checksum when looking for the parent.
    donors = [i for i, s in ones if s[7:62] == new[0][7:62]]
    donor = donors[-1]
    q = [i for i, _ in rows].index(donor)
    old = rows[q][1], rows[q + 1][1]
    for o, n in zip(old, new):
        assert total(o[:68]) % 10 == int(o[68])   # the parent line is valid
        assert o[68] == n[68]                     # and its digit was carried over
        delta = total(n[:68]) - total(o[:68])
        assert (int(o[68]) + delta) % 10 == total(n[:68]) % 10
        status = 'still valid by coincidence' if delta % 10 == 0 else 'stale'
        if o == n:
            status = 'unchanged'
        print(f'   row {at + (n[0] == "2")} {n[2:7]} L{n[0]} <- row {donor + (n[0] == "2")} {o[2:7]}: sum {total(o[:68])} -> '
              f'{total(n[:68])} ({delta:+d}), digit {o[68]} carried over, {status}')
        for e in edits(o[:68], n[:68]):
            print('       ', *e)


for at in (100, 103, 106):
    derive(rows, at)

print('\n5. Sixth mismatch, only in the current CelesTrak datalib copy')
current = tle_rows(src / 'fundamentals/datalib/SGP4-VER.TLE')
print('  ', [(i, s) for i, s in failures(current) if i > 107])
derive(current, 112)

probe = [r.split('|') for r in (here / 'official_probe.input.txt').read_text().splitlines()]
verbatim = {s for _, s in rows}
assert all(set(r[1:3]) <= verbatim for r in probe if 'as published' in r[0] or 'control' in r[0])
assert all(not failures([(0, t) for t in r[1:3]]) for r in probe if 'as published' not in r[0])

print('\n6. Records 33333-33335 in each revision of AIAA 2006-6753')
if shutil.which('pdftotext'):
    for rev in ('', '-Rev1', '-Rev2', '-Rev3'):
        pdf = src / 'celestrak' / f'AIAA-2006-6753{rev}.pdf'
        text = subprocess.run(['pdftotext', '-layout', str(pdf), '-'], capture_output=True).stdout.decode('utf8', 'replace')
        found = sorted(set(re.findall(r'1 (3333[345])U', text)))
        baseline = len(re.findall(r'1 (?:28872|26975|28626)U', text))
        print(f'   {"original" if not rev else rev[1:]}: {found or "absent"} (parent records found: {baseline})')
else:
    print('   skipped, pdftotext is not installed')
