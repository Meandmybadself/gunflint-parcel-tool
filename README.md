# Proposed boundary line adjustment — 51-401-1300 → 51-401-2437

A single-page explainer for a **Boundary Line Adjustment** in Cook County, Minnesota: moving the
~0.42-acre portion of **51-401-1300** that lies south of the Gunflint Trail centerline into the
abutting parcel **51-401-2437**.

> It is written to be handed to the people who have to act on it — **Cook County Land Services,
> the surveyor, and the owners of record on both parcels** — so it states what is being asked for,
> shows it on the county's own parcel and road data, tests it against the three conditions on the
> county's BLA form, and lists what the survey and title work still have to establish.

**Live: https://meandmybadself.github.io/gunflint-parcel-tool/**

Process notes, the application data sheet and the attorney/surveyor scope live in
[ACQUISITION.md](ACQUISITION.md).

## Run it

Open `index.html` — everything loads from local files, no server needed:

```
open index.html
```

Or serve it: `python3 -m http.server 8777`, then <http://127.0.0.1:8777/index.html>. Satellite
tiles need an internet connection; all parcel data is bundled.

Run the geometry and ordinance checks with `node test.js`.

## What is on the page

- **The map** — 51-401-1300 as it stands (gold), the piece proposed to move (blue), the remainder
  (orange), 51-401-2437 as it is today (purple fill) and as proposed (dashed purple), the Gunflint
  Trail centerline, and Austins Landing. Nothing on the map is selectable: the transaction is
  fixed, and the page exists to explain it, not to explore alternatives.
- **The right-of-way control** — the one genuine variable. Whether fee title runs to the Trail
  centerline or stops at the right-of-way changes the piece from **0.42 ac** to about **0.23 ac**
  (at 66 ft). No GIS layer answers this; it is a title and survey question, so both figures are
  carried through the page.
- **The parcels**, side by side: owners of record, legal descriptions, zoning, shoreland
  classification, acreage and assessed value.
- **Before and after** acreages for both parcels, with the deeded-vs-measured discrepancy stated
  rather than papered over.
- **The three conditions** on the county's BLA form, each tested against the geometry.
- **Dimensional compliance** of both resulting parcels under FAR-3.
- **Access** — that each parcel retains legal access to a public road, and the open question of a
  recorded easement over the 118 ft of Austins Landing crossing 51-401-1300.
- **Survey scope and process**, so the next step is unambiguous.

## The proposal in one paragraph

The Gunflint Trail physically crosses the south-west corner of 51-401-1300, cutting off a triangle
of about 0.42 acres that cannot be reached or used from the parcel that owns it. That triangle
abuts 51-401-2437 along roughly 210 ft, and the first 118 ft of the private approach serving
51-401-2437 runs across it. The adjustment moves that triangle to 51-401-2437. Two parcels before,
two parcels after; no new parcel is created.

## How the three conditions are met

| Condition (county BLA form, p. 1) | Where it stands |
|---|---|
| Relocation between abutting existing parcels, no new parcel created | Met — the parcels share ~210 ft of boundary along the south side of the Trail |
| Resulting parcels comply with Zoning Ord. #37, SSTS Ord. #58, Subdivision Ord. #50 §3.3 | 51-401-1300 remains conforming at ~9.17 ac. **51-401-2437 is a substandard lot of record before and after** — disclosed, not glossed; it is a lawful building site under §9.03(A) as a lot in separate ownership from abutting lands |
| Must not create or **increase** a nonconformity | It reduces one: 51-401-2437 goes from 3.76 ac (75% of the 5-acre minimum) to 4.18 ac (84%), and its computed width at the setback line from 256 ft to 301 ft |

This is the outcome Ordinance 37 **§9.03(E)** contemplates — a portion split off a conforming lot
where the remainder still meets the district's lot-size and septic rules *and the new piece is
combined with an adjacent parcel* — accomplished in one instrument rather than two.

51-401-2437 cannot reach 5 acres by this or any adjustment with 51-401-1300: the Trail separates it
from the balance of that parcel, so the triangle is the only land transferable between them.

## The parcels

| | 51-401-1300 | 51-401-2437 |
|---|---|---|
| Owner of record | ENNIS R-STEPHENS A | BENNETT JP-BENNET EWALD AM |
| Address | 8064 Gunflint Trail | 22 Austins Landing |
| Zone / shoreland | FAR-3 · Poplar Lake RD | FAR-3 · Poplar Lake RD |
| Acreage | 9.62 ac GIS / 10.00 ac deeded | 3.77 ac |
| Water frontage | none — non-riparian | ~233 ft (verify) |

Both are in Sec 1, T64N, R2W. FAR-3 requires **5 acres** and **200 ft** of lot width measured at
the front setback line, 85 ft from a county-road centerline; it is stricter than the Poplar Lake
shoreland overlay (1 ac / 150 ft) and controls.

## Files

| File | What it is |
|---|---|
| `index.html` | The page — map, the proposal, conditions, compliance, survey scope, process |
| `engine.js` | Pure geometry + ordinance core; no DOM, so it runs in Node too |
| `data.js` | Bundled parcel, neighbour, road, water and shoreland data (1.8 MB) |
| `test.js` | Headless checks of the split geometry and the §9.03 tests |
| `vendor/` | Leaflet 1.9.4 + Turf 7.1.0, vendored so the page works offline |

## Caveats

This page describes an intent. It is **not a survey, a legal description, a title opinion or a
zoning determination**. Areas are geodesic areas of the county's GIS polygons; frontage and lot
width are computed from 911 road centerlines rather than a located right-of-way, and frontage is
the longest run along a single named road since three roads converge at the south-west corner.
Whether fee title runs to the Trail centerline is unresolved and changes the size of the piece.
Septic siting, wetlands, easements of record and access permits are not modelled. A licensed
surveyor certifies the governing numbers.

Data: Cook County MN ArcGIS (`Tax_Parcel_Layer (Current)`, `Zone_Districts`, `Shoreland_Layer`,
`Public_Waters_Layer`, `911_Road_Centerline`); dimensional standards from
[Cook County Zoning Ordinance 37](https://cms7files1.revize.com/cookcountymn/Ordinances/Zoning%20Ordinance%20Number%2037.pdf)
§4.07, §7.05 and §9.03.

## Licence & data

Code is MIT (see `LICENSE`). Parcel, zoning and road data are public records from Cook County,
Minnesota's ArcGIS services, republished here as a static bundle. Leaflet and Turf.js are vendored
under their own licences.
