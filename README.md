# WorldTrace

WorldTrace is an early-stage public-infrastructure exploration atlas. It combines an interactive orthographic globe, approximate city reference points, Natural Earth land outlines, and a local GeoJSON import workflow.

## Current capabilities

- Drag, wheel, keyboard, and button controls for globe rotation and zoom.
- City reference points with approximate coordinates and city-level confidence labels.
- Generalized Natural Earth 1:110m land outlines for geographic orientation.
- Local GeoJSON import for Point, MultiPoint, LineString, and MultiLineString features.
- Layer toggles for submarine cables, landing stations, data centers, internet exchanges, and other imported features.
- Required source and license metadata for imports, plus optional source URL and update date.
- Local-only import storage, selectable imported point and route geometry, GeoJSON export, and clear controls.
- Optional World Bank country indicators, fetched directly in the browser only after the user selects Load country data.
- Copy coordinates and shareable view links.
- Keyboard focus, reduced-motion support, and mobile layout.
- MapLibre/OpenFreeMap vector globe is the primary view, with worldwide place search, map styles, roads, rail, buildings, mapped 3D building footprints where available, waterways, and green space.
- Optional OpenStreetMap submarine-cable geometry and Packet Clearing House active IXP locations, each loaded only after a user action.
- Clickable IXP points show provider-reported name, city, country, participant count, and update date where available. No traffic is presented as live.

## Data integrity

No authoritative infrastructure dataset is bundled. Infrastructure layers display only data imported by the user. Imported records are labelled user-supplied and unverified. City coordinates are approximate references, not facility locations. Natural Earth coastlines are generalized, public-domain outlines, not infrastructure or navigation data.

GeoJSON imports must use WGS84 longitude/latitude and a FeatureCollection with up to 300 features, 12,000 coordinates, and a 2 MB file size. Supported geometries are Point, MultiPoint, LineString, and MultiLineString. A source name and license field are required. The browser validates and stores normalized data locally; files are not uploaded.

## Development

No package install or build step is required. Open `index.html` in a modern browser or deploy the static project to Vercel.

Run checks:

```sh
node --check app.js
node tests/smoke.mjs
```

## Privacy and legal notes

The app does not use analytics, advertising trackers, or third-party fonts. Opening the detailed map loads MapLibre GL JS/CSS from unpkg.com and OpenFreeMap vector styles/tiles; submitting a place search sends the query to OpenStreetMap Nominatim. These services may receive visitor IP addresses and request metadata. It loads Natural Earth outlines from the same site. World Bank country indicators and OpenStreetMap cable geometry are requested directly from their public APIs only after the user selects the corresponding load action; returned data is held in memory and is not stored. These services may receive the visitor's IP address and request metadata. Imported GeoJSON remains in browser localStorage until exported or cleared.

The privacy, terms, and storage pages are prototype notices, not legal advice. Operator contact details and jurisdiction-specific legal review are still required before a commercial launch. The repository's code license remains to be selected before public distribution.


## Current data layers

The atlas opens on a MapLibre globe with geographic vector detail, and retains the original canvas globe as a fallback. It supports city reference points, locally imported GeoJSON infrastructure features, an optional OpenStreetMap cable layer, an optional Packet Clearing House IXP directory layer, and a World Bank country-indicator explorer. The country layer includes population, population density, age bands, GDP per capita, poverty, life expectancy, health expenditure, and internet use. It loads the latest available observation per country; observation years vary and are displayed in country details.

Country dots are anchored to World Bank country reference coordinates, commonly capital locations. Dot size is a population cue, not a gridded population distribution. The map does not infer cable paths or private network links. An optional OpenStreetMap layer can display community-mapped submarine communication lines, with incomplete coverage clearly labeled and ODbL attribution shown.

Religion, race, and ethnicity are included as research categories but are not presented as complete global datasets. Pew's global religious estimates are available for 201 countries and territories for 2010 and 2020, but its downloadable data requires an account and reuse terms must be checked. Race and ethnicity definitions differ substantially between national statistical systems, so any future layer must retain country-specific definitions and source dates.

See [DATA_SOURCES.md](DATA_SOURCES.md) for indicator codes, source links, licensing notes, and data limitations.
