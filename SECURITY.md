# Security Policy

## Status and scope

WorldTrace is an educational public-infrastructure explorer concept. The main branch currently contains documentation rather than a live data service. The supported development line is `main`.

## Report a vulnerability

Do not publish exploit details in a public issue. Use GitHub's private vulnerability reporting feature from the repository's **Security** tab when enabled. Otherwise contact the repository owner privately through GitHub before disclosure.

## Security and privacy requirements

- Use public datasets with documented provenance, reuse terms, attribution, publication date, and access date.
- Do not publish private customer connections, credentials, non-public network diagrams, sensitive operational details, or inferred facility locations as facts.
- Distinguish verified, approximate, and unverified geometry in both data and interface. Never imply that a line between endpoints is a confirmed cable route.
- Validate coordinates and dataset schemas before display. Treat external datasets and map tiles as untrusted input.
- Avoid collecting visitor location or analytics unless necessary, disclosed, and consented to where required.
- Keep any future API keys server-side, restrict provider access, and apply request limits.

Only test systems and accounts you own or are explicitly authorized to assess.
