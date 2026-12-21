# WorldTrace data sources and provenance

## Current city-reference layer

The initial globe includes approximate city-center coordinates for eight major cities. These are manually curated geographic orientation references, not records of infrastructure facilities.

| Field | Current value |
|---|---|
| Dataset type | City-level orientation references |
| Geographic precision | Approximate city center |
| Infrastructure status | Not an infrastructure dataset |
| Source attribution | Manually curated for the prototype |
| Last reviewed | 20 December 2026 |
| Confidence | Suitable for broad geographic orientation only |

The points must not be interpreted as data centers, submarine cable landing stations, internet exchanges, network nodes, or exact facility locations.

## Infrastructure data admission rules

Before a real infrastructure layer is enabled, its dataset record must document:

1. Publisher and canonical source URL.
2. Dataset name, version, publication date, and retrieval date.
3. License and whether redistribution or derived geometry is permitted.
4. Coordinate precision and whether positions are exact, generalized, or approximate.
5. Coverage gaps, known limitations, and confidence level.
6. Attribution text required by the publisher.
7. A validation procedure for coordinates, duplicates, and invalid geometry.

Do not infer missing routes or facility positions. Keep uncertain records out of the visible layer until they can be labeled accurately.

## Planned review

Potential sources will be evaluated individually before integration. The presence of a public map or webpage does not automatically grant permission to copy its dataset, geometry, or imagery.
