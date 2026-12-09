# Contributing data to WorldTrace

WorldTrace is intended to explain public internet infrastructure without overstating what its sources prove. Data quality and provenance are part of the product, not optional metadata.

## Before proposing a dataset

A contribution should:

1. Use a source that is publicly accessible and suitable for redistribution or linking.
2. Record the publisher, exact source URL, publication or release date, access date, and license or terms.
3. Describe what each location or route represents. Do not turn a general region, landing area, or illustrative line into a precise facility location.
4. State the confidence and geographic precision of each record.
5. Explain known gaps, stale records, and limitations.

Do not submit private customer connections, credentials, non-public network diagrams, sensitive operational details, or inferred infrastructure locations presented as facts. Do not claim to show live traffic unless a legitimate public source actually provides it.

## Record checklist

Every infrastructure record should carry the following information, either directly or through its dataset manifest:

| Field | Purpose |
| --- | --- |
| `id` | Stable identifier within the dataset |
| `name` | Human-readable name from the source |
| `kind` | Infrastructure category, such as cable, landing station, data center, or exchange |
| `geometry` | Coordinates or route geometry, with its precision stated |
| `source.publisher` | Organization responsible for the source |
| `source.url` | Direct source or dataset URL |
| `source.publishedAt` | Source publication or release date, when known |
| `source.accessedAt` | Date the contributor accessed the source |
| `source.license` | License or terms governing reuse |
| `attribution` | Required credit wording |
| `confidence` | Evidence-based confidence level |
| `notes` | Caveats, approximations, and unresolved questions |

Use an explicit unknown or null value when a fact is unavailable. Never fill gaps with guesses.

## Confidence and geometry

Use these labels consistently:

- **Verified:** the source directly identifies the feature and supports the represented location or geometry.
- **Approximate:** the source supports the feature's general area or relationship, but not the exact geometry. The interface must visibly label it approximate.
- **Unverified:** evidence is insufficient for display as a factual infrastructure record. Keep it out of published datasets until better evidence is available.

Coordinates should use longitude and latitude in that order when stored as GeoJSON. Validate longitude within -180 to 180 and latitude within -90 to 90. A route drawn between known endpoints is not proof of the actual cable path.

## Suggested contribution format

Include this information in a pull request:

- **Dataset and source:** publisher, URL, release date, and license.
- **Records added or changed:** identifiers and categories.
- **Attribution:** exact credit required by the source.
- **Precision and confidence:** explain what is known and what is approximate.
- **Validation:** checks performed and any remaining limitations.

## Review standard

A contribution should be rejected or revised if its source cannot be checked, its reuse terms are unclear, its attribution is missing, or its geometry claims more precision than the evidence supports. When uncertain, omit the record rather than publish a misleading one.

WorldTrace is an educational public-infrastructure explorer. It is not a network-monitoring, surveillance, routing, or operational-planning system.
