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
```

The shortest-path service uses Dijkstra's algorithm over a weighted transit graph. The current graph is intentionally small and demonstrates the algorithm; the browser still uses its bundled full transit data for the main planner.

## Run

```powershell
mvn spring-boot:run
```

The service listens on `http://localhost:8080` or the Railway-provided `PORT`.
