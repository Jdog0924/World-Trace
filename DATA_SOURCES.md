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


## Global country indicators

WorldTrace's global data explorer requests country metadata and indicator observations from the World Bank API at runtime. Requests are anonymous, read-only, and made directly from the visitor's browser. No API key or user account is required.

The current indicator catalog includes:

| Topic | Indicator | World Bank code |
|---|---|---|
| Total population | Population, total | \`SP.POP.TOTL\` |
| Population density | Population density (people per sq. km of land area) | \`EN.POP.DNST\` |
| Age | Population ages 0–14 (% of total) | \`SP.POP.0014.TO.ZS\` |
| Age | Population ages 15–64 (% of total) | \`SP.POP.1564.TO.ZS\` |
| Age | Population ages 65+ (% of total) | \`SP.POP.65UP.TO.ZS\` |
| Wealth | GDP per capita (current US$) | \`NY.GDP.PCAP.CD\` |
| Poverty | Poverty headcount ratio at $3.00 a day (2021 PPP) | \`SI.POV.DDAY\` |
| Health | Life expectancy at birth | \`SP.DYN.LE00.IN\` |
| Health | Current health expenditure per capita (current US$) | \`SH.XPD.CHEX.PC.CD\` |
| Connectivity | Individuals using the Internet (% of population) | \`IT.NET.USER.ZS\` |

The interface uses each country's latest non-empty observation. The observation year can differ by country and indicator and is shown in the selected country profile. Missing observations remain missing. Dot positions use World Bank country reference coordinates, commonly the capital, and are not population-density raster cells.

Source documentation:
- World Bank API query guide: https://datahelpdesk.worldbank.org/knowledgebase/articles/898599-indicator-api-queries
- World Bank API basic calls: https://datahelpdesk.worldbank.org/knowledgebase/articles/898581
- World Bank data comparability limitations: https://datatopics.worldbank.org/world-development-indicators/sources-and-methods.html

## Religion, race, and ethnicity

Pew Research Center's global religious composition estimates cover 201 countries and territories for 2010 and 2020, drawing on more than 2,700 sources. Its downloadable workbook requires a Pew account and its use terms must be reviewed before redistribution or integration. WorldTrace links to the dataset but does not scrape the interactive table or fabricate missing values:
https://www.pewresearch.org/dataset/dataset-of-global-religious-composition-estimates-for-2010-and-2020/

Race and ethnicity categories are not defined or collected consistently across countries. WorldTrace will not publish a misleading global ranking or infer individual identity. Any future country-level layer must identify the national statistical authority, source year, local definition, categories, coverage, and comparability limitations for every country. These layers must remain visibly distinct from the World Bank indicators.

## Infrastructure routes and licensing

TeleGeography explains that its underlying geocoded submarine cable route and landing-point data is available under an annual license. Public visibility of its map does not grant permission to copy its route dataset. WorldTrace therefore accepts properly licensed GeoJSON imports and does not draw guessed cable paths:
https://www2.telegeography.com/submarine-cable-faqs-frequently-asked-questions

PeeringDB provides a public, community-maintained interconnection database and API documentation:
https://www.peeringdb.com/apidocs/

Natural Earth country boundaries and land outlines are public-domain geographic context:
https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/

WHO's Global Health Observatory provides country health indicators and an OData API. A future health-data connector should use the current API and preserve indicator-specific notes and country consultation caveats:
https://www.who.int/data/gho/info/gho-odata-api


## OpenStreetMap submarine communication lines

WorldTrace offers an optional Overpass API query for OpenStreetMap ways tagged as submarine communication lines. The query uses the documented OSM tags \`communication=line\` with \`submarine=yes\`, \`location=underwater\`, or \`seamark:type=cable_submarine\`. Returned features are drawn as community-mapped route geometry and labeled as incomplete coverage. They must not be treated as a complete cable inventory, an authoritative route source, or a source for operational status.

- OpenStreetMap telecom mapping guidance: https://wiki.openstreetmap.org/wiki/Telecoms
- \`submarine=yes\` tagging: https://wiki.openstreetmap.org/wiki/Key:submarine
- \`communication=line\` tagging: https://wiki.openstreetmap.org/wiki/Tag:communication%3Dline
- OpenStreetMap copyright and ODbL attribution: https://www.openstreetmap.org/copyright
- Overpass API: https://wiki.openstreetmap.org/wiki/Overpass_API

The map must display OpenStreetMap contributor attribution whenever this layer is visible. Query results are transient and are not silently persisted or redistributed as a separate static dataset.


## OpenStreetMap submarine cable overlay

The optional cable overlay queries the OpenStreetMap Overpass API for mapped ways tagged as submarine communication cables. It is requested only after the visitor selects the load button. Coverage is incomplete and the result is not a complete inventory of global cable systems. Map data attribution is shown in the interface. OpenStreetMap data is available under the Open Database License (ODbL); review the current terms before redistribution or derived commercial use.

- Overpass API: https://overpass-api.de/
- OpenStreetMap copyright and attribution: https://www.openstreetmap.org/copyright
- OpenStreetMap ODbL: https://www.openstreetmap.org/copyright


## Deep-zoom basemap

The optional detailed map uses OpenFreeMap vector styles and tiles based on OpenStreetMap-derived data. It is geographic basemap context, not a verified infrastructure inventory. Street, rail, building, water, and green-space coverage varies by location and zoom. Three-dimensional building extrusion is shown only where the underlying vector tiles expose suitable building-height attributes.

- OpenFreeMap: https://openfreemap.org/
- OpenStreetMap copyright and attribution: https://www.openstreetmap.org/copyright
- MapLibre GL JS: https://maplibre.org/maplibre-gl-js/docs/

The detailed map displays provider-supplied map attribution. OpenStreetMap submarine cable geometry is a separate, optional overlay sourced from the Overpass API and remains incomplete community mapping.


## Internet exchange point locations (Packet Clearing House)

WorldTrace can load the active IXP directory from the Packet Clearing House public API after the visitor selects the IXP layer:

- Endpoint: https://www.pch.net/api/ixp/directory/Active
- Dataset publisher: Packet Clearing House (PCH)
- Fields used: exchange name, city, country, provider-reported latitude and longitude, active status, participant count, last-update date, and website URL.
- License/terms: Creative Commons Attribution-NonCommercial-ShareAlike 3.0 Unported (CC BY-NC-SA 3.0), as stated by PCH.
- Retrieval: live browser request, only after the visitor chooses to load the layer. The returned points remain in memory and are not saved as a bundled or redistributable dataset.
- Attribution: Packet Clearing House, [IXP dataset and API](https://www.pch.net/ixp/data).
- Confidence: provider-reported exchange location. Coordinates can represent a general exchange location rather than an individual facility entrance. Records with missing or invalid coordinates and non-active status are omitted.
- Limitations: this directory is not a complete global inventory. Participant counts are provider-reported directory fields, not live measurements. WorldTrace deliberately does not display PCH traffic fields or imply that the map shows real-time traffic.

The PCH API terms are non-commercial. Do not use this dataset in a commercial deployment without first obtaining permission or replacing it with a dataset whose license permits the intended use.
