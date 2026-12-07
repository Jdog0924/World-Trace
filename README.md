# WorldTrace

**Explore the physical infrastructure behind the global internet.**

WorldTrace is an interactive 3D globe concept for understanding the systems that connect the world: submarine cable routes, landing stations, data centers, internet exchanges, and major connectivity hubs.

> Status: Early development. This repository currently contains the product direction. Geographic datasets and live visualization are not yet integrated.

## Product goals

- Explore a 3D globe with smooth zoom, rotation, and location navigation.
- Toggle infrastructure layers independently.
- Inspect cable systems, landing points, data centers, and exchange locations.
- Show source, publication date, and confidence for each dataset.
- Distinguish verified infrastructure records from approximate or illustrative geometry.
- Explain how global connectivity is distributed without implying access to private network traffic.

## Data integrity

WorldTrace will not invent infrastructure locations or routes. Every real-world layer must have a documented source, attribution, license, and update date. Approximate routes will be visibly labeled as approximate. Missing or uncertain data will remain missing or uncertain.

The project will focus on public infrastructure information. It will not map private customer connections, expose sensitive operational details, or claim to show real-time internet traffic without a legitimate public data source.

## Planned technology

- TypeScript and a modern web application stack
- WebGL-based 3D globe visualization
- Typed geographic data models
- Documented, attributable public datasets
- Automated validation for coordinates and dataset integrity

## Roadmap

- [ ] Establish the web app and visual foundation
- [ ] Build the interactive globe and navigation controls
- [ ] Define a source-aware infrastructure data model
- [ ] Integrate an initial, properly attributed public dataset
- [ ] Add selectable layers and detailed location panels
- [ ] Add search, filtering, and geographic comparisons
- [ ] Improve performance, accessibility, and mobile behavior

## Development

WorldTrace is an educational exploration project. It is not a network monitoring, routing, or operational planning tool.

## License

License to be selected before public distribution.
