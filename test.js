/* Headless check of the boundary line adjustment geometry and the ordinance tests. */
const fs = require('fs');
const turf = require('./vendor/turf.min.js');
global.window = {}; (0, eval)(fs.readFileSync('./data.js','utf8').replace(/window\.DATA/g,'global.__D'));
const DATA = global.__D;
const createEngine = require('./engine.js');
const E = createEngine(DATA, turf);
const S = DATA.subject, Z = DATA.zoning, A = DATA.access;
const RECV = A.yourPin;

let fails = 0;
const ok = (cond, msg, extra='') => { console.log(`${cond?'  ok  ':' FAIL '} ${msg} ${extra}`); if(!cond) fails++; };

console.log('\n=== 51-401-1300 as it stands ===');
const whole = E.evaluate(E.PARCEL);
console.log(`  area ${whole.ac.toFixed(2)} ac (county GIS ${S.acresGis}, deeded ${S.acresDeed})`);
console.log(`  frontage ${Math.round(whole.front)} ft · width@setback ${Math.round(whole.widthFt)} ft`);
ok(Math.abs(whole.ac - S.acresGis) < 0.05, 'geodesic area matches county GIS acreage');
ok(whole.front > 100, 'it has Gunflint Trail frontage');
ok(whole.conforming, 'it conforms as a single FAR-3 lot today');

/* ---- the piece the adjustment moves: south of the Gunflint Trail centerline ---- */
console.log('\n=== the line: the Gunflint Trail centerline ===');
const rd = E.splitAlongRoad();
const moved = E.evaluate(rd.A), rem = E.evaluate(rd.B);
console.log(`  moved piece:  ${moved.ac.toFixed(3)} ac · frontage ${Math.round(moved.front)} ft · ` +
  `width ${Math.round(moved.widthFt)} ft`);
console.log(`  1300 remainder: ${rem.ac.toFixed(3)} ac · frontage ${Math.round(rem.front)} ft · ` +
  `${rem.conforming ? 'CONFORMING' : 'non-conforming'}`);
[0, 66, 100].forEach(w => console.log(`     net of ${String(w).padStart(3)} ft ROW: ${E.netOfRowAc(rd.A, w).toFixed(3)} ac`));
ok(Math.abs(moved.ac + rem.ac - whole.ac) < 0.02, 'the two pieces conserve total area');
ok(moved.ac < 0.6, 'the piece south of the Trail is under 0.6 ac', `(${moved.ac.toFixed(3)} ac)`);
ok(E.netOfRowAc(rd.A, 66) < moved.ac, 'and shrinks once a 66 ft right-of-way is excluded',
   `(${moved.ac.toFixed(3)} -> ${E.netOfRowAc(rd.A, 66).toFixed(3)} ac)`);
ok(moved.front < 500, 'frontage is bounded by road length, not the piece perimeter',
   `(${Math.round(moved.front)} ft; the perimeter-based measure gave 686 ft)`);
ok(moved.frontageBy.length > 1 && moved.frontRoad === 'Gunflint Trail',
   'and it is attributed to one named road, not summed across the junction',
   `(${moved.frontageBy.map(f => f.name + ' ' + Math.round(f.ft) + 'ft').join(', ')})`);
ok(!moved.conforming && moved.ac < Z.minAcres, 'it could not be an independent FAR-3 lot');
ok(rem.conforming, 'the remainder of 51-401-1300 still conforms on its own');
rem.checks.filter(c => !c.ok).forEach(c => console.log(`       ✕ ${c.label} → ${c.got}`));

const sev = E.severanceTest(moved, rem);
ok(sev.severable, '§9.03(E) applies — remainder conforms, the moved piece must be combined');
ok(!sev.remnantIndependentlyBuildable, 'the moved piece is never an independent building site');

/* ---- combination with 51-401-2437, and the three BLA conditions ---- */
console.log(`\n=== combination with ${RECV} ===`);
const eff = E.combineEffect(rd.A, RECV);
ok(!!eff, 'the receiving parcel is present in the loaded extent');
console.log(`  before: ${eff.before.ac.toFixed(2)} ac (${eff.before.areaPct.toFixed(0)}% of 5 ac), ` +
  `${Math.round(eff.before.widthFt)} ft (${eff.before.widthPct.toFixed(0)}% of 200 ft)`);
console.log(`  after:  ${eff.after.ac.toFixed(2)} ac (${eff.after.areaPct.toFixed(0)}%)`);
ok(eff.adjoins, 'condition 1 — the parcels abut, so the line moves between existing parcels');
ok(rem.conforming, 'condition 2 — the resulting 51-401-1300 complies with FAR-3');
ok(!eff.before.conforming && !eff.after.conforming,
   'condition 2 caveat — 51-401-2437 is substandard both before and after, and must be disclosed');
ok(eff.after.areaPct > eff.before.areaPct, 'condition 3 — the nonconformity is reduced, not increased',
   `(${eff.before.areaPct.toFixed(0)}% -> ${eff.after.areaPct.toFixed(0)}%)`);
ok(eff.after.widthFt !== null && eff.before.widthFt !== null
   && eff.after.widthFt >= eff.before.widthFt,
   'and lot width at the setback line does not shrink either',
   `(${Math.round(eff.before.widthFt)} -> ${Math.round(eff.after.widthFt)} ft)`);
ok(eff.after.ac < Z.minAcres, 'it still cannot reach 5 acres', `(${eff.after.ac.toFixed(2)} ac)`);
ok(eff.before.passes66, 'it clears the §9.03(B) 66% thresholds, so no forced merger under §9.03(C)');
ok(E.eligibleRecipients(rd.A, [RECV]).length === 1, 'exactly one lawful recipient under §9.03(E)');

// the north remainder cannot reach it — the Trail is in the way
const nb = E.parcelByPin(RECV);
ok(!E.contiguous(rd.B, nb.gj),
   'the remainder of 51-401-1300 is NOT contiguous with it, so no further land can be moved');

console.log(`\n${fails === 0 ? 'ALL CHECKS PASSED' : fails + ' CHECK(S) FAILED'}\n`);
process.exit(fails ? 1 : 0);
