# WorldTrace

WorldTrace is an early-stage public-infrastructure exploration atlas. It combines an interactive orthographic globe, approximate city reference points, Natural Earth land outlines, and a local GeoJSON import workflow.

## Current capabilities

- Drag, wheel, keyboard, and button controls for globe rotation and zoom.
- City reference points with approximate coordinates and city-level confidence labels.
- Generalized Natural Earth 1:110m land outlines for geographic orientation.
- Local GeoJSON import for Point, MultiPoint, LineString, and MultiLineString features.
- Layer toggles for submarine cables, landing stations, data centers, internet exchanges, and other imported features.
- Required source and license metadata for imports, plus optional source URL and update date.
- Local-only import storage, GeoJSON export, and clear controls.
- Copy coordinates and shareable view links.
- Keyboard focus, reduced-motion support, and mobile layout.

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

The app does not use analytics, advertising trackers, third-party fonts, or external map tiles. It loads the Natural Earth outline JSON from the same site. Imported GeoJSON remains in browser localStorage until exported or cleared.

The privacy, terms, and storage pages are prototype notices, not legal advice. Operator contact details and jurisdiction-specific legal review are still required before a commercial launch. The repository's code license remains to be selected before public distribution.
