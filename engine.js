/**
 * engine.js — pure geometry core for the boundary line adjustment between
 * 51-401-1300 and 51-401-2437. No DOM, no Leaflet: loadable in the browser
 * (as `createEngine`) and in Node (`require('./engine.js')`) so the math can be
 * tested headlessly.
 *
 * There is exactly one line under consideration — the Gunflint Trail centerline
 * where it crosses 51-401-1300 — so the only split this exposes is that one.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.createEngine = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {

  const M2AC = 1 / 4046.8564224;
  const M2FT = 3.280839895;
  const FT2M = 1 / M2FT;

  return function createEngine(DATA, turf) {
    const S = DATA.subject, Z = DATA.zoning;

    /* ---- local metric frame (equirectangular; exact enough at parcel scale) ---- */
    const ring0 = S.rings[0];
    const LAT0 = ring0.reduce((s, p) => s + p[1], 0) / ring0.length;
    const LON0 = ring0.reduce((s, p) => s + p[0], 0) / ring0.length;
    const rad = LAT0 * Math.PI / 180;
    const MPD_LAT = 111132.92 - 559.82 * Math.cos(2 * rad) + 1.175 * Math.cos(4 * rad);
    const MPD_LON = 111412.84 * Math.cos(rad) - 93.5 * Math.cos(3 * rad);
    const toM = ([lon, lat]) => [(lon - LON0) * MPD_LON, (lat - LAT0) * MPD_LAT];
    const toLL = ([x, y]) => [LON0 + x / MPD_LON, LAT0 + y / MPD_LAT];

    const closeRing = r =>
      (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? r.concat([r[0]]) : r;
    const poly = rings => turf.polygon(rings.map(closeRing));

    const PARCEL = poly(S.rings);

    /* Roads that actually run along this parcel are the ones that can give it access. */
    const ROADS_M = [];
    DATA.roads.forEach(r => r.paths.forEach(p => ROADS_M.push({ name: r.name, pts: p.map(toM) })));
    const ACCESS_ROADS = ROADS_M.filter(r => /Gunflint|Austins|Rockwood/i.test(r.name));

    const SETBACK_M = Z.roadCenterlineFt * FT2M; // front setback line, 85 ft off centerline
    const FRONT_TOL = 20;                        // metres each side of centerline counted as frontage

    /* ---------------- geometry helpers (all in the metric frame) ---------------- */
    function segDist(p, a, b) {
      const vx = b[0] - a[0], vy = b[1] - a[1], wx = p[0] - a[0], wy = p[1] - a[1];
      const L2 = vx * vx + vy * vy;
      let t = L2 ? (wx * vx + wy * vy) / L2 : 0;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(a[0] + t * vx - p[0], a[1] + t * vy - p[1]);
    }
    function distToRoads(p) {
      let m = Infinity;
      for (const r of ACCESS_ROADS)
        for (let i = 0; i < r.pts.length - 1; i++) m = Math.min(m, segDist(p, r.pts[i], r.pts[i + 1]));
      return m;
    }
    function eachRing(gj, fn) {
      const g = gj.geometry || gj;
      const polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
      polys.forEach(rings => rings.forEach(fn));
    }
    /**
     * Walk the piece's boundary and attribute each sampled metre to the single nearest
     * road segment. Returns [{seg:[a,b], len}] for segments the piece actually fronts on,
     * so frontage is never double-counted where two segments run close together.
     */
    function frontingSegments(gj) {
      const acc = new Map();
      eachRing(gj, ring => {
        for (let i = 0; i < ring.length - 1; i++) {
          const a = toM(ring[i]), b = toM(ring[i + 1]);
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const steps = Math.max(1, Math.ceil(L / 2));
          for (let s = 0; s < steps; s++) {
            const t = (s + 0.5) / steps;
            const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            let bestD = Infinity, key = null, seg = null;
            for (let ri = 0; ri < ACCESS_ROADS.length; ri++) {
              const r = ACCESS_ROADS[ri];
              for (let j = 0; j < r.pts.length - 1; j++) {
                const d = segDist(p, r.pts[j], r.pts[j + 1]);
                if (d < bestD) { bestD = d; key = ri + ':' + j; seg = [r.pts[j], r.pts[j + 1]]; }
              }
            }
            if (bestD <= FRONT_TOL && key !== null) {
              const e = acc.get(key) || { len: 0, seg };
              e.len += L / steps;
              acc.set(key, e);
            }
          }
        }
      });
      return [...acc.values()];
    }
    /** Distance from a metric point to the piece's boundary; 0 when the point is inside it. */
    function distToPiece(p, gj) {
      if (turf.booleanPointInPolygon(turf.point(toLL(p)), gj)) return 0;
      let m = Infinity;
      eachRing(gj, ring => {
        for (let i = 0; i < ring.length - 1; i++) {
          const d = segDist(p, toM(ring[i]), toM(ring[i + 1]));
          if (d < m) m = d;
        }
      });
      return m;
    }
    /**
     * Frontage is the length of ROAD that runs alongside the piece — not the length of the
     * piece's boundary that happens to sit near a road. The distinction matters for a thin
     * remnant lying inside the road corridor, where nearly the whole perimeter is "near" the
     * centerline and a boundary-based measure would report several times the true frontage.
     */
    /** Frontage broken out per named road, longest first. */
    function frontageBy(gj) {
      if (!gj) return [];
      const acc = new Map();
      for (const r of ACCESS_ROADS) {
        const name = r.name.trim();
        for (let i = 0; i < r.pts.length - 1; i++) {
          const a = r.pts[i], b = r.pts[i + 1];
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (L < 0.01) continue;
          const steps = Math.max(1, Math.ceil(L / 2));
          for (let s = 0; s < steps; s++) {
            const t = (s + 0.5) / steps;
            const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            if (distToPiece(p, gj) <= FRONT_TOL) acc.set(name, (acc.get(name) || 0) + L / steps);
          }
        }
      }
      return [...acc.entries()].map(([name, m]) => ({ name, ft: m * M2FT }))
                               .sort((x, y) => y.ft - x.ft);
    }
    /**
     * The frontage that matters is the longest run along a SINGLE road. Several roads
     * converge at the south-west corner of this parcel, and summing them would treble-count
     * what is really one point of access.
     */
    function frontageFt(gj) {
      const by = frontageBy(gj);
      return by.length ? by[0].ft : 0;
    }
    /** Longest uninterrupted run of the segment a→b lying inside gj, in metres. */
    function maxRunInside(gj, a, b) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.ceil(L / 2);
      let run = 0, best = 0;
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        if (turf.booleanPointInPolygon(turf.point(toLL(p)), gj)) { run += L / steps; if (run > best) best = run; }
        else run = 0;
      }
      return best;
    }
    /**
     * Lot width per Ordinance 37 §2.51 — the *narrowest* distance between the side lot
     * lines, measured at the minimum front setback line. For each road the piece actually
     * fronts on we lay a line parallel to that road, offset SETBACK_M onto the piece's side,
     * and take the longest continuous run inside the piece. §2.51 asks for the narrowest,
     * so we take the minimum of those runs across the fronting roads. A piece with no
     * frontage has no front setback line and therefore no measurable width.
     */
    function widthFtAtSetback(gj) {
      if (!gj) return null;
      const segs = frontingSegments(gj).filter(e => e.len * M2FT >= 15);
      if (!segs.length) return null;
      let narrowest = null;
      for (const { seg } of segs) {
        const [a, b] = seg;
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
        if (L < 1) continue;
        const ux = dx / L, uy = dy / L, EXT = 700;
        let w = null;
        for (const sgn of [1, -1]) {           // offset toward whichever side the piece is on
          const nx = -uy * sgn, ny = ux * sgn;
          const c0 = [a[0] + nx * SETBACK_M - ux * EXT, a[1] + ny * SETBACK_M - uy * EXT];
          const c1 = [b[0] + nx * SETBACK_M + ux * EXT, b[1] + ny * SETBACK_M + uy * EXT];
          const r = maxRunInside(gj, c0, c1);
          if (r > 0 && (w === null || r > w)) w = r;
        }
        if (w !== null && (narrowest === null || w < narrowest)) narrowest = w;
      }
      return narrowest === null ? null : narrowest * M2FT;
    }
    const areaAc = gj => (gj ? turf.area(gj) * M2AC : 0);

    /* ---------------- the split ---------------- */
    const safe = fn => { try { return fn(); } catch (e) { return null; } };

    /* The Gunflint Trail centerline through this parcel, west→east and extended past both ends. */
    function trailCenterline() {
      const bb = turf.bbox(PARCEL);
      let pts = [];
      DATA.roads.filter(r => /Gunflint/i.test(r.name)).forEach(r => r.paths.forEach(p => pts.push(...p)));
      pts = pts.filter(p => p[0] > bb[0] - 0.01 && p[0] < bb[2] + 0.01)
               .sort((a, c) => a[0] - c[0])
               .filter((p, i, A) => i === 0 || Math.hypot(p[0] - A[i - 1][0], p[1] - A[i - 1][1]) > 1e-7);
      if (pts.length < 2) return null;
      const ext = (p, q, d) => [p[0] + (p[0] - q[0]) * d, p[1] + (p[1] - q[1]) * d];
      return [ext(pts[0], pts[1], 40), ...pts, ext(pts.at(-1), pts.at(-2), 40)];
    }

    /**
     * Split on the road that physically crosses the parcel. A = the piece south of the
     * Gunflint Trail, B = the remainder north of it.
     */
    function splitAlongRoad() {
      const line = trailCenterline();
      if (!line) return { A: null, B: null, line: null };
      const S_LAT = turf.bbox(PARCEL)[1] - 0.05;
      const southHalf = turf.polygon([[...line, [line.at(-1)[0], S_LAT], [line[0][0], S_LAT], line[0]]]);
      return {
        A: safe(() => turf.intersect(turf.featureCollection([PARCEL, southHalf]))),
        B: safe(() => turf.difference(turf.featureCollection([PARCEL, southHalf]))),
        line
      };
    }

    /** Area left after removing a road right-of-way of the given total width, in acres. */
    function netOfRowAc(gj, rowFt) {
      if (!gj) return 0;
      const line = trailCenterline();
      if (!line || !rowFt) return areaAc(gj);
      const buf = safe(() => turf.buffer(turf.lineString(line), rowFt / 2, { units: 'feet' }));
      if (!buf) return areaAc(gj);
      const net = safe(() => turf.difference(turf.featureCollection([gj, buf])));
      return net ? areaAc(net) : 0;
    }

    /* ---------------- compliance ---------------- */
    /**
     * acScale rebases measured (geodesic) area onto a chosen acreage basis. The county's
     * GIS polygon computes 9.62 ac while the deed recites 10.00 — and the 5-acre minimum
     * turns on which figure a surveyor certifies, so the caller picks the basis.
     */
    function evaluate(gj, acScale) {
      if (!gj || areaAc(gj) < 0.01) return null;
      const ac = areaAc(gj) * (acScale || 1);
      const by = frontageBy(gj);
      const front = by.length ? by[0].ft : 0;
      const widthFt = widthFtAtSetback(gj);
      const checks = [
        { ok: ac >= Z.minAcres, label: `Lot area ≥ ${Z.minAcres} ac`, got: `${ac.toFixed(2)} ac` },
        { ok: front > 1, label: 'Frontage on a public road',
          got: front > 1 ? `${Math.round(front)} ft on ${by[0].name}` : 'none — landlocked' },
        { ok: widthFt !== null && widthFt >= Z.minWidthFt, label: `Lot width ≥ ${Z.minWidthFt} ft at setback`,
          got: widthFt === null ? 'n/a (no frontage)' : `${Math.round(widthFt)} ft` }
      ];
      return { gj, ac, front, frontRoad: by.length ? by[0].name : null, frontageBy: by, widthFt, checks, conforming: checks.every(c => c.ok) };
    }
    /** Can this piece stand on its own as a building site — access and frontage width? */
    const buildable = e => e.front > 1 && e.widthFt !== null && e.widthFt >= Z.minWidthFt;

    /**
     * Ordinance 37 §9.03(E): a portion may be split off a conforming lot provided the
     * REMAINDER still satisfies the district's lot-size and septic rules, and the new
     * piece is combined with an adjacent parcel. That is the test the proposed adjustment
     * has to satisfy, so it is reported on its own rather than as a step in a valuation.
     *
     * `remnant` is the piece being moved, `remainder` what the source parcel keeps.
     */
    function severanceTest(eMoved, eRemainder) {
      if (!eMoved || !eRemainder) return null;
      return {
        remainderConforms: eRemainder.conforming,
        remainderBuildable: buildable(eRemainder),
        remnantAc: eMoved.ac,
        remnantIndependentlyBuildable: buildable(eMoved) && eMoved.conforming,
        /* severable when the source parcel's remainder still stands on its own; the moved
           piece is never an independent lot, which is why it must be combined. */
        severable: eRemainder.conforming && !eMoved.conforming
      };
    }

    /* ---------------- common ownership (Ordinance 37 §9.03) ---------------- */

    const parcelByPin = pin => {
      const c = DATA.context.find(x => x.pin === pin);
      return c ? { ...c, gj: poly(c.rings) } : null;
    };

    /**
     * §9.03(B) lets an individual lot in a group of contiguous commonly-owned lots stay a
     * separate parcel for sale or development only if it is at least 66% of the district's
     * lot-width AND lot-size standards. §9.03(C) forces anything failing that test to be
     * combined with its neighbours. So for a commonly-owned substandard lot the 66% margin
     * is what stands between it and compulsory merger.
     */
    function lotOfRecordTest(gj) {
      const ac = areaAc(gj), w = widthFtAtSetback(gj);
      return {
        ac, widthFt: w,
        areaPct: 100 * ac / Z.minAcres,
        widthPct: w === null ? null : 100 * w / Z.minWidthFt,
        conforming: ac >= Z.minAcres && w !== null && w >= Z.minWidthFt,
        passes66: ac >= 0.66 * Z.minAcres && w !== null && w >= 0.66 * Z.minWidthFt
      };
    }

    const contiguous = (a, b) => {
      try { return turf.booleanIntersects(turf.buffer(a, 2, { units: 'feet' }), b); }
      catch (e) { return false; }
    };

    /** What absorbing `remnant` does to a commonly-owned neighbour's standing under §9.03(B). */
    function combineEffect(remnant, pin) {
      const nb = parcelByPin(pin);
      if (!nb || !remnant) return null;
      const before = lotOfRecordTest(nb.gj);
      const merged = safe(() => turf.union(turf.featureCollection([nb.gj, remnant])));
      const after = merged ? lotOfRecordTest(merged) : before;
      return { pin, nb, before, after, merged, adjoins: contiguous(remnant, nb.gj) };
    }

    /** Owned neighbours that physically adjoin a given piece — the lawful recipients under §9.03(E). */
    function eligibleRecipients(remnant, ownedPins) {
      return (ownedPins || []).map(p => parcelByPin(p)).filter(Boolean)
        .filter(nb => remnant && contiguous(remnant, nb.gj));
    }

    return {
      PARCEL, toM, toLL, closeRing, areaAc,
      parcelByPin, lotOfRecordTest, combineEffect, eligibleRecipients, contiguous,
      frontageFt, frontageBy, widthFtAtSetback, evaluate, buildable, severanceTest,
      splitAlongRoad, trailCenterline, netOfRowAc,
      LAT0, LON0, M2AC, M2FT, ACCESS_ROADS
    };
  };
});
