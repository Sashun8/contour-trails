# Contour

**[Open the live app](https://sashun8.github.io/contour-trails/)**

![Contour showing a trail on a contour map with its elevation profile](docs/desktop.jpg)

A small offline trail viewer built with AI coding tools.

**To run it,** download this repo (**Code**, then **Download ZIP**), unzip it and open `app/Contour.html` in a current browser. GitHub only shows the source. That one file includes the four maps and works in airplane mode. On a phone, open it in a browser that runs local HTML and JavaScript. Some file preview apps only display a document.

The editable version starts at [app/index.html](app/index.html). Keep the rest of `app/` alongside it. No installation, build, account, external libraries or map service required. On a static HTTPS host the editable version also caches its fixed assets after the first successful visit. Browser caches can be evicted. Keep the portable copy for dependable offline use.

## Explore

- Select the trail name to change routes. The distance, climb and time are for the line shown in one direction.
- Trace the profile or tap a point on the line to link the two views. Select **Steepest** to frame that stretch, then select it again to reset. The open circle marks the start, the filled circle the finish.
- Use the unit button to switch between metric and US units. Contour intervals stay in metres.
- Drag the map or use its zoom and fit controls. With the map focused, use the arrows, +, − and Home. With the profile focused, use arrows, Shift with arrows, Home or End.
- Choose **Open GPX** or drop a file anywhere. Try [the synthetic test track](tests/example.gpx) for a 2.22 km walk with 100 m of climb and a 37 minute estimate.

## Privacy and GPX limits

The browser reads the selected file into memory. No uploads, analytics, geolocation, persistence of tracks or external elevation lookups. Reload to clear the imported route. The sole external link in the viewer is the OpenStreetMap credit on example maps. The optional service worker caches only the listed application files.

Use UTF-8 GPX with track segments or route points, up to 12 MiB and 100,000 points. Tracks take priority over routes. Separate segments are summed without connecting the gaps. Standalone waypoints, stationary duplicates and segments with fewer than two distinct positions are skipped. Files containing DTDs or entity declarations are rejected.

Imported routes use a north-up projected grid and their own elevations. Missing heights on any retained point disable the elevation profile, grade and ascent. The viewer then shows a distance scale and pace-only time. Recorded heights are unsmoothed, so noise can increase climb. Very large tracks may be slow. The projection is intended for local walks away from the poles.

## Measurements

- Distance sums horizontal haversine legs with a mean Earth radius of 6,371,008.8 m. Elevation is excluded from distance.
- Climb sums positive height changes and descent sums negative changes in magnitude.
- Steepest is the largest absolute average grade over a continuous 250 m, signed for direction. Grade is 100 × elevation change ÷ horizontal distance. Linear interpolation places the window edges between samples. If every segment is shorter, the longest segment sets the window length.
- The metric version of Naismith’s rule gives **hours = distance in km ÷ 5 + climb in m ÷ 600**. Times round to the nearest minute. The imperial formula displays rounded equivalents of the same rates. Pace-only mode omits climb.

These are estimates for comparing profiles. The clock ignores descents, rest, altitude, exposure, weather, stairs and cable delays. It can substantially understate the time required. The viewer has no current closure, permit, water or safety information. It is unsuitable for navigation or deciding whether a trip is safe.

## Sources and licences

The references below identify the recorded sources and terms.

| Route | Source and limitations |
| --- | --- |
| Half Dome | Simplified OpenStreetMap route from Happy Isles to Half Dome. The falls are nearby landmarks. |
| South Kaibab | OpenStreetMap [relation 2836796](https://www.openstreetmap.org/relation/2836796). From the South Rim to just past Black Bridge, short of Bright Angel Campground. |
| Manitou Incline | OpenStreetMap [way 56228063](https://www.openstreetmap.org/way/56228063). Only five original vertices. The profile samples ground along the connecting lines. |
| Barr Trail | OpenStreetMap [relation 4467561](https://www.openstreetmap.org/relation/4467561). The line is shorter than published trail mileage. Uses the coarser Manitou backdrop. |

**Routes, landmarks and water** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Routes were retrieved via Overpass on 2026-12-19. Landmark coordinates come from the route notes, waypoints and waterfall records. Water is drawn where available from OSM landcover masks. It is incomplete. The derived route database [app/data/routes.js](app/data/routes.js) is supplied under ODbL 1.0 as machine-readable longitude, latitude and elevation triples, labels and projected bounds. Keep the credit, licence notice and database available when redistributing.

**Elevation** courtesy of the U.S. Geological Survey, 3D Elevation Program (3DEP) ImageServer. These are US public domain. See [USGS credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits).

The maps and profiles were prepared once by a separate script that is not in this repo. It samples the projected grids along the mapped lines at intervals of at most about 12 m. It then smooths the profile with a Gaussian filter (24 m standard deviation, 48 m on Barr). Shaded relief uses northwest illumination, elevation tints, local relief and contours. The colours do not classify vegetation. Cliff edges, bridges, simplified tracks and smoothing can shift slope and elevation estimates. The displayed figures are calculated from the bundled data, independent of published trail statistics.

New application code uses browser APIs and system fonts. No third-party code or fonts are bundled. The application code is MIT licensed; the map data keeps the terms above.

## Verification and optional tools

From the project folder run `node --test tests/*.test.js` with current Node and Python 3. Tests cover the math, GPX logic, all four datasets, simulated controls, cache paths and portable file integrity. GPX tests use Python’s XML parser as a DOM stand-in.

- `node tools/portable.cjs` refreshes the optional all-in-one copy after editing the static files.
- `tools/record.cjs` runs the app against a stand-in page and records what it draws. The viewer tests use it.
