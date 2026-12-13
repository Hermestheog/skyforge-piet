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
