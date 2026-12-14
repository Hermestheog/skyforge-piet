<!-- Submitted 2026-12-13 with the owner's approval: https://github.com/aholinch/sgp4/issues/10
     Searched 2026-12-13: no existing report for the JavaScript file. Issue #1 was the Java version. -->

# JavaScript TLE parser never reports mismatched satellite IDs, and reporting any parse error throws

Two small bugs in `src/js/sgp4.js` at 552cb14 together mean the parser cannot report a problem with its input.

**1. The ID check compares line 1 with itself.** Lines 2474 and 2476 both read `line1.substring(2,7)`, so "ids don't match" is never reached. `TLE.java` reads `line2` here. The orbit then comes from line 2 while `getObjectID()` returns the ID from line 1.

**2. `addParseError` (line 2672) uses `parseErrors` instead of `this.parseErrors`.** It throws a `ReferenceError` for any line under 68 characters. Fixing only the first bug would make mismatched IDs throw as well. It also calls `.length()`, which should be `.length`.

## Reproduce

Save as `mismatch.js` in the repository root and run `node mismatch.js`. Both lines are from `data/SGP4-VER.TLE`.

```js
// Save in the root of an aholinch/sgp4 checkout and run: node mismatch.js
const fs = require('fs'), vm = require('vm');
const TLE = vm.runInThisContext(fs.readFileSync('src/js/sgp4.js', 'utf8') + '\n;TLE');

// Both lines are verbatim from data/SGP4-VER.TLE, but from different satellites.
const line1of06251 = '1 06251U 62025E   06176.82412014  .00008885  00000-0  12808-3 0  3985';
const line2of08195 = '2 08195  64.1586 279.0717 6877146 264.7651  20.2257  2.00491383225656';

const tle = new TLE(line1of06251, line2of08195);
console.log('ID:', tle.getObjectID(), '| parse errors:', tle.getParseErrors());

try {
  const short = new TLE(line1of06251.slice(0, 60), line2of08195);
  console.log('short line | parse errors:', short.getParseErrors());
} catch (e) {
  console.log('short line |', e.name + ':', e.message);
}
```

Output, leaving out the epoch that the parser logs:

```text
ID: 6251 | parse errors: null
short line | ReferenceError: parseErrors is not defined
```

Expected:

```text
ID: 6251 | parse errors: ids don't match
short line | parse errors: line1 too short
```

## Possible fix

```diff
--- a/src/js/sgp4.js
+++ b/src/js/sgp4.js
@@ -2473,7 +2473,7 @@
         
         this.objectID = line1.substring(2,7).trim();
         
-        var o2 = line1.substring(2,7).trim();
+        var o2 = line2.substring(2,7).trim();
         
         if(this.objectID != o2)this.addParseError("ids don't match");
 
@@ -2671,13 +2671,13 @@
     
     addParseError(err)
     {
-        if(parseErrors == null || parseErrors.trim().length() == 0)
+        if(this.parseErrors == null || this.parseErrors.trim().length == 0)
         {
-            parseErrors = err;
+            this.parseErrors = err;
         }
         else
         {
-            parseErrors = parseErrors+"; "+err;
+            this.parseErrors = this.parseErrors+"; "+err;
         }
     }
     
```

With this change the script prints the expected output, all 33 records in `sgp4-ver.jsonp` still parse without errors, and `verify()` in `testsgp4.js` reports the same position and velocity errors as before. Tested with Node 24.

I saw that the project doesn't take pull requests, so I'm sending this as an issue only.
