# Payana Routing API

Small Java 21 + Spring Boot API that demonstrates object-oriented design and exposes a shortest-path endpoint for the website.

## OOP design

- Encapsulation: `Stop`, `RouteLeg`, and `RoutePlan` protect their state through immutable fields.
- Abstraction: `ShortestPathService` hides graph construction and path reconstruction from the web layer.
- Polymorphism: `TransportMode` selects the transport behavior represented by each route leg.
- Separation of concerns: domain models, routing service, and REST controller are separate packages.

## API

```text
GET /api/v1/routes/health
GET /api/v1/routes/shortest?from=majestic&to=rvitm
GET /api/stops
GET /api/nearby?lat=12.97&lon=77.59&radiusKm=3
POST /api/journeys
GET /api/realtime/buses
GET /api/realtime/status
GET /api/v1/tracking/bmtc/vehicles
GET /api/bmtc/data/{routes|stops|termini|notes|sources|timings|route-stops|metro-lines}
GET /api/knowledge?question=How do I reach the airport?
GET /api/trains?station=Bengaluru
GET /api/flights?airport=BLR
POST /api/rides/quotes
```

The shortest-path service uses Dijkstra's algorithm over a weighted transit graph. The current graph is intentionally small and demonstrates the algorithm; the browser still uses its bundled full transit data for the main planner.

The additional mobility endpoints provide cached BMTC GTFS-Realtime vehicles, public BMTC network datasets, nearby-stop lookup, OSRM/Nominatim route planning, and a local keyword knowledge service. Railway, aviation, and ride quotes are explicit provider contracts and return a clear unavailable response until an authorized provider is configured.

## Run

```powershell
mvn spring-boot:run
```

The service listens on `http://localhost:8080` or the Railway-provided `PORT`.

When the static frontend is served by `dev-server.js` on port 8000, it automatically
uses `http://localhost:8080` for the live BMTC endpoint. For another deployment,
set `window.PAYANA_API_BASE_URL` before loading `src/js/app.js`.
