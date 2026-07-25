/* Headless check of the split geometry + valuation math. */
const fs = require('fs');
const turf = require('./vendor/turf.min.js');
const win = {}; 
global.window = {}; (0, eval)(fs.readFileSync('./data.js','utf8').replace(/window\.DATA/g,'global.__D'));
const DATA = global.__D;
const createEngine = require('./engine.js');
const E = createEngine(DATA, turf);
const S = DATA.subject, Z = DATA.zoning, mdl = DATA.model.nonRip;

let fails = 0;
const ok = (cond, msg, extra='') => { console.log(`${cond?'  ok  ':' FAIL '} ${msg} ${extra}`); if(!cond) fails++; };
const money = n => '$'+Math.round(n).toLocaleString();

console.log('\n=== whole parcel ===');
const whole = E.evaluate(E.PARCEL);
console.log(`  area ${whole.ac.toFixed(2)} ac (county GIS ${S.acresGis}, deeded ${S.acresDeed})`);
console.log(`  frontage ${Math.round(whole.front)} ft · width@setback ${Math.round(whole.widthFt)} ft`);
ok(Math.abs(whole.ac - S.acresGis) < 0.05, 'geodesic area matches county GIS acreage');
ok(whole.front > 100, 'whole parcel has road frontage');
ok(whole.conforming, 'whole parcel conforms as a single FAR-3 lot');
const predWhole = mdl.base + mdl.rate * whole.ac;
ok(Math.abs(predWhole - S.land)/S.land < 0.05,
   'model predicts the actual assessment within 5%', `(${money(predWhole)} vs ${money(S.land)})`);

const show = (tag, r) => {
  const a = E.evaluate(r.A), b = E.evaluate(r.B);
  console.log(`\n=== ${tag} ===`);
  for (const [n, e] of [['A', a], ['B', b]]) {
    if (!e) { console.log(`  ${n}: empty`); continue; }
    console.log(`  ${n}: ${e.ac.toFixed(2)} ac · frontage ${Math.round(e.front)} ft · ` +
      `width ${e.widthFt === null ? 'n/a' : Math.round(e.widthFt) + ' ft'} · ` +
      `${e.conforming ? 'CONFORMING' : 'non-conforming'} · ${money(E.valueOf(e, mdl.base, mdl.rate).v)}`);
    e.checks.filter(c => !c.ok).forEach(c => console.log(`       ✕ ${c.label} → ${c.got}`));
  }
  return [a, b];
};

// 1. East–west cut: north lot / south lot
let [a, b] = show('east–west cut at 50% (north lot / south lot)', E.splitStraight(0, 0.5));
ok(Math.abs(a.ac + b.ac - whole.ac) < 0.02, 'halves sum to the whole');
const north = a.ac && a.front < b.front ? a : b, south = north === a ? b : a;
ok(north.front < 1, 'the north half is landlocked (no Gunflint Trail frontage)');
ok(south.front > 100, 'the south half keeps the road frontage');
ok(!north.conforming && !south.conforming, 'neither half conforms (both under 5 ac)');

// 2. North–south cut: east lot / west lot
[a, b] = show('north–south cut at 50% (east lot / west lot)', E.splitStraight(90, 0.5));
ok(Math.min(a.widthFt, b.widthFt) < Z.minWidthFt,
   `the narrower half falls under the ${Z.minWidthFt} ft width minimum`,
   `(${Math.round(a.widthFt)} / ${Math.round(b.widthFt)} ft)`);
ok(a.ac < Z.minAcres && b.ac < Z.minAcres, 'and both halves are under 5 acres');

// 3. Best case for an east–west cut: give the south lot exactly 5 acres
const target = Z.minAcres / whole.ac;
[a, b] = show(`east–west cut sized to a ${Z.minAcres}-acre south lot`, E.splitStraight(0, target));
const s2 = a.front > b.front ? a : b, n2 = s2 === a ? b : a;
ok(s2.ac >= Z.minAcres - 0.02, 'the road-fronting lot reaches the 5-acre minimum', `(${s2.ac.toFixed(2)} ac)`);
ok(n2.ac < Z.minAcres, 'which leaves the back lot under 5 acres', `(${n2.ac.toFixed(2)} ac)`);
ok(n2.front < 1, 'and the back lot has no road frontage');

// 4. Sweep every cut angle/position — does ANY split produce two conforming lots?
console.log('\n=== exhaustive sweep: is any two-lot split conforming? ===');
let best = null, found = 0;
for (let ang = 0; ang < 180; ang += 5) {
  for (let p = 5; p <= 95; p += 2) {
    const r = E.splitStraight(ang, p / 100);
    const ea = E.evaluate(r.A), eb = E.evaluate(r.B);
    if (!ea || !eb) continue;
    if (ea.conforming && eb.conforming) found++;
    const score = Math.min(ea.ac, eb.ac);
    if (!best || score > best.score) best = { score, ang, p, ea, eb };
  }
}
console.log(`  tested ${36 * 46} cuts · conforming pairs found: ${found}`);
console.log(`  most balanced: ${best.ea.ac.toFixed(2)} ac + ${best.eb.ac.toFixed(2)} ac ` +
  `(bearing ${best.ang}°) — smaller lot short of the ${Z.minAcres} ac minimum by ` +
  `${(Z.minAcres - Math.min(best.ea.ac, best.eb.ac)).toFixed(2)} ac`);
ok(found === 0, 'no straight cut yields two conforming FAR-3 lots');

// 5. Valuation arithmetic under the hypothetical that both lots WERE conforming
console.log('\n=== valuation ===');
const half = whole.ac / 2;
const asTwoSites = 2 * (mdl.base + mdl.rate * half);
console.log(`  if two conforming ${half.toFixed(2)}-ac lots were possible: ${money(asTwoSites)} ` +
  `vs ${money(S.land)} whole (+${money(asTwoSites - S.land)})`);
const splitReal = (mdl.base + mdl.rate * half) + (mdl.rate * half);
console.log(`  south buildable + landlocked north (actual outcome):     ${money(splitReal)} ` +
  `(${splitReal >= S.land ? '+' : ''}${money(splitReal - S.land)})`);
ok(asTwoSites > S.land * 1.4, 'a conforming split would create substantial value');
ok(Math.abs(splitReal - S.land) / S.land < 0.15, 'a landlocked split creates essentially none');

/* ---- the Gunflint Trail physically crosses the parcel ---- */
console.log('\n=== split on the Gunflint Trail centerline ===');
const rd = E.splitAlongRoad();
const sth = E.evaluate(rd.A), nth = E.evaluate(rd.B);
console.log(`  south of Trail: ${sth.ac.toFixed(3)} ac · frontage ${Math.round(sth.front)} ft · ` +
  `width ${Math.round(sth.widthFt)} ft`);
console.log(`  north remainder: ${nth.ac.toFixed(3)} ac · frontage ${Math.round(nth.front)} ft · ` +
  `${nth.conforming ? 'CONFORMING' : 'non-conforming'}`);
[0, 66, 100].forEach(w => console.log(`     net of ${String(w).padStart(3)} ft ROW: ${E.netOfRowAc(rd.A, w).toFixed(3)} ac`));
ok(Math.abs(sth.ac + nth.ac - whole.ac) < 0.02, 'trail split conserves total area');
ok(sth.ac < 0.6, 'the piece south of the Trail is under 0.6 ac', `(${sth.ac.toFixed(3)} ac)`);
ok(sth.front < 500, 'frontage is bounded by road length, not the piece perimeter',
   `(${Math.round(sth.front)} ft; the perimeter-based measure gave 686 ft)`);
ok(sth.frontageBy.length > 1 && sth.frontRoad === 'Gunflint Trail',
   'and it is attributed to one named road, not summed across the junction',
   `(${sth.frontageBy.map(f => f.name + ' ' + Math.round(f.ft) + 'ft').join(', ')})`);
ok(!sth.conforming && sth.ac < Z.minAcres, 'it cannot be an independent FAR-3 lot');
ok(nth.conforming, 'the north remainder still conforms on its own');

const scR = E.valueScenarios(sth, nth, mdl.base, mdl.rate, 0);
ok(scR.severable, 'so §9.03(E) severance applies — remainder conforms, remnant must be combined');
ok(scR.keeper === 'B', 'the north remainder keeps the building site');
console.log(`  south piece at the marginal rate: ${money(scR.adjustment.A)}`);
console.log(`  north remainder:                  ${money(scR.adjustment.B)}`);
const prem = E.valueScenarios(sth, nth, mdl.base, mdl.rate, 5000);
ok(Math.round(prem.adjustment.A - scR.adjustment.A) === 5000, 'assemblage premium flows through');

/* ---- common ownership: Ordinance 37 §9.03 ---- */
console.log('\n=== common ownership of 51-401-2437 ===');
const OWNED = DATA.ownedDefault;
const eff = E.combineEffect(rd.A, '51-401-2437');
ok(!!eff, 'the adjoining parcel is present in the loaded extent');
console.log(`  before: ${eff.before.ac.toFixed(2)} ac (${eff.before.areaPct.toFixed(0)}% of 5 ac), ` +
  `${Math.round(eff.before.widthFt)} ft (${eff.before.widthPct.toFixed(0)}% of 200 ft)`);
console.log(`  after absorbing the sliver: ${eff.after.ac.toFixed(2)} ac (${eff.after.areaPct.toFixed(0)}%)`);
ok(eff.adjoins, 'it adjoins the piece south of the Trail, so §9.03(E) has a lawful recipient');
ok(!eff.before.conforming, 'it is itself substandard — under the 5-acre minimum');
ok(eff.before.passes66, 'but it clears the §9.03(B) 66% test, so no forced merger under §9.03(C)');
ok(eff.after.areaPct > eff.before.areaPct, 'absorbing the sliver widens that margin',
   `(${eff.before.areaPct.toFixed(0)}% -> ${eff.after.areaPct.toFixed(0)}%)`);
ok(eff.after.ac < Z.minAcres, 'though it still cannot reach 5 acres', `(${eff.after.ac.toFixed(2)} ac)`);
ok(E.eligibleRecipients(rd.A, OWNED).length === 1, 'exactly one eligible recipient');
// the north remainder cannot reach it — the Trail is in the way
const nb = E.parcelByPin('51-401-2437');
ok(!E.contiguous(rd.B, nb.gj), 'the north remainder is NOT contiguous with it, so no more land can be moved across');

console.log(`\n${fails === 0 ? 'ALL CHECKS PASSED' : fails + ' CHECK(S) FAILED'}\n`);
process.exit(fails ? 1 : 0);
