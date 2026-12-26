# Payana

Payana is a browser-based Bengaluru transit and journey-planning website. It combines a map, bundled public-transport reference data, OpenStreetMap search and routing, nearby transit discovery, route planning, GPS navigation, emergency contacts, and local feedback capture.

## Features

- Bengaluru map with OpenStreetMap attribution, place search, aerial imagery, and an optional OSM building-extrusion 3D mode.
- Multimodal journey planning for BMTC bus, Namma Metro, rail, walking, and car estimates.
- Bundled BMTC, metro, rail, and Karnataka place data for route discovery without a database connection.
- Nearby stops and stations with optional live BMTC vehicle positions.
- GPS-follow navigation with walking and driving guidance, including step-by-step route instructions.
- Saved Home and Work places, route preferences, and light/dark appearance settings.
- Emergency call links for 112, 108, 100, and 101.
- Feedback form that stores the latest submission locally in the browser.

## Technology stack

- **Frontend:** semantic HTML5, CSS3, and vanilla JavaScript.
- **Map:** Leaflet.js with OpenStreetMap tiles, Nominatim search, Overpass map/building features, Esri aerial tiles, and OSRM-compatible routing services.
- **Transit data:** bundled TSV reference data loaded by `src/js/transit-data-loader.js`.
- **Java OOP backend:** Java 21, Spring Boot, immutable domain models, service/controller separation, and a Dijkstra shortest-path API in `backend/`.
- **C DSA module:** a standalone weighted graph and Dijkstra implementation in `native-dsa/`.
- **Hosting:** Vercel for the static frontend and Railway for the optional Java API.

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

The optional Spring Boot service in `backend/` can provide this endpoint. A deployment using a different API origin can set `window.PAYANA_API_BASE_URL` before loading `src/js/app.js`.

## Deploy

### Vercel frontend

Import this repository into Vercel with the project root set to `/`. It is a static site: use no build command and leave the output directory empty. Vercel serves `index.html` directly.

### Railway Java API

Create a Railway service from this repository and use the repository root as the service root. `railway.toml` builds the Maven project in `backend/`, starts the Spring Boot JAR, and exposes `/api/v1/routes/health` as the health check. Set `PORT` through Railway automatically; no database is required for the demonstration routing endpoint.

The frontend can call the deployed API by defining `window.PAYANA_API_BASE_URL` before `src/js/app.js` loads. The core browser planner remains functional when the optional API is unavailable.

## Data

The browser loads the following bundled reference files from `data/transit/`:

- BMTC stops, routes, and route-stop relationships
- Metro stations and route-stop relationships
- Rail stations, stops, and trains
- Karnataka places

These are reference data, not live schedules. Walking and driving durations are estimates. No train platform arrivals or metro live positions are invented.

## Repository structure

```text
.
├── index.html                 Browser entry point
├── src/css/app.css            Website styles and responsive layout
├── src/js/app.js              Map, search, routing, navigation, and menu logic
├── src/js/transit-data-loader.js  Bundled transit-data loader and route model
├── data/transit/...           Bundled TSV files used by the website
├── backend/                   Java OOP Spring Boot routing API
├── native-dsa/                C graph/Dijkstra DSA module
└── railway.toml               Railway backend deployment configuration
```

## External services

The website uses OpenStreetMap tiles and community routing/search services, including Nominatim, Overpass, OSRM, and the public walking router. Aerial mode uses Esri World Imagery. The 3D mode is an in-map visualization of OSM building footprints and mapped building levels; it is not photographic street imagery. Follow each provider's usage policy and retain visible attribution for deployments.

## Privacy notes

Home/Work labels, appearance preferences, route preferences, and feedback are stored in this browser. Location is requested only after the user chooses a location feature. Location is not sent to Payana by default.

## License

See [LICENSE](LICENSE).
