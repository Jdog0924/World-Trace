# WorldTrace

WorldTrace is an interactive atlas for exploring the public physical infrastructure behind global connectivity.

## Current build

The first browser experience is available in `index.html`:

- Interactive globe with pointer-based rotation and zoom.
- Selectable city-level reference points and a searchable location list.
- Responsive layout with keyboard-accessible controls and a reduced-motion preference.
- Explicit status labels for infrastructure layers that are not yet backed by verified datasets.
- No analytics, accounts, external fonts, third-party embeds, or network requests in the current prototype.

The city coordinates are approximate orientation references only. They are not data-center, cable landing, exchange, or other facility coordinates. The globe does not display live traffic or private network connections.

## Data integrity

WorldTrace will not invent infrastructure locations or routes. Each real infrastructure layer must include its source, license, attribution, publication or retrieval date, geographic precision, and confidence. Approximate geometry must be labeled as approximate. See [DATA_SOURCES.md](DATA_SOURCES.md).

## Planned infrastructure layers

- Submarine cable systems and documented route geometry.
- Cable landing stations with source-backed locations and precision labels.
- Data centers and internet exchanges where redistribution and location accuracy permit.
- Search, filtering, region comparisons, and dataset update history.

A layer stays unavailable until its dataset has been reviewed. The current city-reference layer is a navigation aid, not an infrastructure dataset.

## Development

No build step or runtime dependencies are required. Open `index.html` in a modern browser.

Run the automated source and JavaScript syntax checks with:

```sh
npm test
```

## Deployment

The repository is connected to the `world-trace` Vercel project. It is configured as a static site with security response headers. Preview and production deployments are built from Git commits.

## Scope and limitations

WorldTrace is an educational public-infrastructure exploration project. It is not a network monitoring, routing, security reconnaissance, or operational planning tool. It does not collect user location or other personal information in this prototype.

## License

No software license has been selected yet. Until one is added, do not assume this repository grants permission to redistribute or reuse its contents.
