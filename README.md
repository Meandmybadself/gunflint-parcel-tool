# Parcel 51-401-1300 — subdivision & valuation tool

Interactive tool for splitting **8064 Gunflint Trail** (Cook County, MN) into two shapes and
valuing each, checked against the zoning that actually governs the parcel.

> Built for a specific question: a 10-acre parcel on the Gunflint Trail is worth $84,800 as one
> lot, but almost none of that value is in the acreage. This tool exists to work out what a
> *portion* of it is worth once zoning, road access and Cook County's subdivision rules are
> applied to a line you draw on a map.

**Live: https://meandmybadself.github.io/gunflint-parcel-tool/**

## Run it

Just open `index.html` — everything loads from local files, no server needed:

```
open index.html
```

Or serve it if you prefer: `python3 -m http.server 8777` then visit
<http://127.0.0.1:8777/index.html>. Satellite tiles need an internet connection; the parcel
data is bundled.

Run the geometry/valuation checks with `node test.js`.

## Files

| File | What it is |
|---|---|
| `index.html` | The UI — map, split tools, compliance panel, valuation, comps chart |
| `engine.js` | Pure geometry + valuation core; no DOM, so it runs in Node too |
| `data.js` | Bundled parcel, neighbour, road, water, shoreland and comp data (1.8 MB) |
| `test.js` | Headless checks of the split maths and the zoning tests |
| `vendor/` | Leaflet 1.9.4 + Turf 7.1.0, vendored so the page works offline |

## How to use it

- **Straight cut** — set the bearing (0° cuts east–west into a north and a south lot; 90° cuts
  north–south into an east and a west lot) and slide the position.
- **Draw shape** — click to trace Parcel A freehand; Parcel B is the remainder. Use this for
  flag lots and other irregular configurations.
- **Cut on the Trail** (`#road`) — splits on the Gunflint Trail centerline, which physically
  clips the parcel's south-west corner. Parcel A is the piece south of the Trail. The
  right-of-way slider shows how much of it survives once the public ROW is removed.
- **Mark what you own** — click any neighbouring parcel on the map to toggle it as yours
  (purple outline, saved to `localStorage`; seeded with `51-401-2437`). Ownership decides who
  may lawfully receive a severed piece under §9.03(E) and whether §9.03(B)/(C) merger rules
  apply, so the legal panel recomputes when you change it.
- **Area basis** — switch between the county's measured polygon (9.62 ac) and the deeded
  acreage (10.00 ac). The 5-acre minimum turns on which one a surveyor certifies.

Modes are linkable: `index.html#road` and `index.html#draw`.

## The parcel

A strip roughly **377 ft wide by 1,250 ft deep**, running north from the Gunflint Trail into
Superior National Forest. Legal description `SW OF NE EX E 990 FT` — the west 330 ft of the
SW¼ of the NE¼, Sec 1, T64N, R2W. All of its road frontage is at the **south end**.

- Zoned **FAR-3** (Forest/Agriculture Residential): minimum **5 acres**, minimum **200 ft**
  lot width, measured at the front setback line 85 ft from the county-road centerline.
- The southern portion sits inside the **Poplar Lake shoreland overlay** (Recreational
  Development: 150 ft / 1 acre). FAR-3 is stricter and controls.
- Non-riparian — about 370 ft from the water, across the Trail.
- The Trail **crosses the parcel**, cutting a **0.42-acre** triangle off the south-west corner
  (0.23 ac net of a 66 ft right-of-way). That remnant is 124 ft deep at most and is not
  lakefront; it abuts two waterfront parcels, 51-401-4210 and 51-401-2437.

## Who owns what, and why it matters

The two parcels are **separately owned**, and the tool is written from the buyer's side:

| Parcel | Owner | Size | Assessed |
|---|---|---|---|
| 51-401-1300 (subject) | ENNIS R-STEPHENS A | 9.62 ac | $91,300 |
| 51-401-2437 (yours) | BENNETT JP-BENNET EWALD AM | 3.76 ac | $1,395,900 |

51-401-2437 is **22 Austins Landing**, acquired 2025-07-02. Severing the piece south of the
Trail is therefore an **arm's-length purchase**, not a boundary tidy-up between parcels in one
hand.

- **§9.03(E)** — the route: Ennis severs the piece, conveys it, and it merges into 2437. The
  "combined with an adjacent parcel" condition is satisfied because the sliver adjoins 2437
  along ~210 ft, and the remainder (9.17 ac) still conforms.
- **§9.03(A)** — governs 2437 today. It is a substandard lot of record at 3.76 ac, but it
  qualifies as a building site because it is *in separate ownership from abutting lands*.
- **§9.03(B)/(C)** — the 66% common-ownership merger rules **do not currently apply**, precisely
  because the parcels are separately owned. If they ever came into one hand, 2437 clears the
  test comfortably: 75% of the area minimum and 128% of the width minimum.

Absorbing the sliver moves 2437 from 3.76 → 4.18 ac. It cannot reach 5 acres: the Trail
separates 2437 from the north remainder, so the sliver is the only land transferable without
crossing the highway.

## Access

**Austins Landing is a private road** (911 centerline route system `70`,
`RoadAuthoritySimple: Private`). Of its 303 ft, the first **118 ft crosses 51-401-1300** — the
sliver — before reaching 2437.

You are **not landlocked**, though: 2437 abuts Cook County **CSAH 12** for **340 ft clear of the
sliver**, against a 200 ft district minimum, so a new approach is geometrically available. That
caps the sliver's worth to you at roughly the cost of relocating the entrance rather than the
value of access itself.

> **Check the July 2025 title commitment** for a recorded easement over that 118 ft. Whether one
> exists is the difference between a nice-to-have and a real exposure, and no GIS layer answers it.

## The valuation model

Fitted on 44 privately-owned **non-waterfront** parcels of 1–15 acres within ~4 miles:

```
land value = $64,042 + $1,930 per acre     (R² = 0.10)
```

Applied to this parcel it predicts $82,614 against the actual $84,800 assessment — within 2.6%.

The **low R² is the finding, not a defect**. Out here acreage explains very little of land
value: a 10-acre back lot is assessed barely above a 2-acre one because nearly all the value
is the right to build one dwelling, not the dirt. Waterfront parcels are a different market
entirely (~$152k base + $14,970/acre) and are excluded.

This is why the tool reports scenarios rather than a single number:

- **Two conforming lots** — each piece clears every test and earns its own site value. This is
  where subdivision value comes from, and it roughly *doubles* the land value.
- **Sever & combine (§9.03 E)** — the line can't create two lots, but Ordinance 37 §9.03(E)
  allows a portion to be split off a conforming lot when the remainder still meets the
  district's lot-size and septic rules *and the new piece is combined with an adjacent
  parcel*. The remainder keeps the building site; the severed piece is worth its marginal
  acreage rate plus whatever assemblage premium a neighbour will pay (an input in the UI).
- **Naïve pro-rata** — shown only for comparison. It is the wrong model here, because it
  assumes an acre of landlocked back land is worth what the road-fronting acre is worth.

## Caveats

Analysis aid only — not a survey, an appraisal, or a zoning determination. Assessed values are
the county's, which track market value imperfectly. Frontage and lot width are computed from
911 road centerlines, not from a located right-of-way; frontage is the longest run along a
single named road, since three roads converge at the south-west corner. Whether fee title
runs to the Trail centerline or stops at the right-of-way is a title question the GIS cannot
answer, and it changes the size of the south piece. Septic siting, wetlands, easements of
record and access permits are not modelled and can independently defeat a split.

Data: Cook County MN ArcGIS (`Tax_Parcel_Layer (Current)`, `Zone_Districts`, `Shoreland_Layer`,
`Public_Waters_Layer`, `911_Road_Centerline`); dimensional standards from
[Cook County Zoning Ordinance 37](https://cms7files1.revize.com/cookcountymn/Ordinances/Zoning%20Ordinance%20Number%2037.pdf)
§4.07 and §7.05.

## Licence & data

Code is MIT (see `LICENSE`). Parcel, zoning and road data are public records from Cook County,
Minnesota's ArcGIS services, republished here as a static bundle. Leaflet and Turf.js are
vendored under their own licences.
