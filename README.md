# Payana

Payana is a browser-based Bengaluru transit and journey-planning website. It combines a map, bundled public-transport reference data, OpenStreetMap search and routing, nearby transit discovery, route planning, GPS navigation, emergency contacts, and local feedback capture.

## Features

- Bengaluru map with OpenStreetMap attribution and place search.
- Multimodal journey planning for BMTC bus, Namma Metro, rail, walking, and car estimates.
- Bundled BMTC, metro, rail, and Karnataka place data for route discovery without a database connection.
- Nearby stops and stations with optional live BMTC vehicle positions.
- GPS-follow navigation with walking and driving guidance.
- Saved Home and Work places, route preferences, and light/dark appearance settings.
- Emergency call links for 112, 108, 100, and 101.
- Feedback form that stores the latest submission locally in the browser.

## Run locally

The website must be served over HTTP so the browser can load the bundled TSV files. From the repository root, use any static HTTP server, such as VS Code Live Server, or:

```powershell
node -e "const http=require('http'),fs=require('fs'),path=require('path'); const root=process.cwd(); http.createServer((req,res)=>{let p=path.join(root,decodeURIComponent(req.url.split('?')[0])); if(req.url==='/'||req.url.endsWith('/')) p=path.join(p,'index.html'); fs.readFile(p,(e,d)=>{if(e){res.statusCode=404;return res.end('Not found')} res.end(d)})}).listen(8000)"
```

Open <http://localhost:8000> after starting the server. Do not open `index.html` directly with `file://`.

## Optional live BMTC feed

The website works without a backend. Live BMTC positions are enabled when a compatible endpoint is available at:

```text
GET /api/v1/tracking/bmtc/vehicles
```

The optional Spring Boot service in `backend/` can provide this endpoint. A deployment using a different API origin can set `window.PAYANA_API_BASE_URL` before loading `script.js`.

## Data

The browser loads the following bundled reference files from `website-data/data/src/main/assets/`:

- BMTC stops, routes, and route-stop relationships
- Metro stations and route-stop relationships
- Rail stations, stops, and trains
- Karnataka places

These are reference data, not live schedules. Walking and driving durations are estimates. No train platform arrivals or metro live positions are invented.

## Repository structure

```text
.
├── index.html                 Browser entry point
├── styles.css                 Website styles and responsive layout
├── script.js                  Map, search, routing, navigation, and menu logic
├── data.js                    Bundled transit-data loader and route model
├── website-data/data/...      Bundled TSV files used by the website
├── backend/                   Optional Spring Boot live-feed proxy
├── database/                  Backend database schema and seed data
├── docs/                      Project documentation
└── docker-compose.yml         Optional PostgreSQL/PostGIS and Redis services
```

## External services

The website uses OpenStreetMap tiles and community routing/search services, including Nominatim, Overpass, OSRM, and the public walking router. Follow each provider's usage policy and retain visible OpenStreetMap attribution for deployments.

## Privacy notes

Home/Work labels, appearance preferences, route preferences, and feedback are stored in this browser. Location is requested only after the user chooses a location feature. Location is not sent to Payana by default.

## License

See [LICENSE](LICENSE).
