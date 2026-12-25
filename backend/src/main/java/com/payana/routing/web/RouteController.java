package com.payana.routing.web;

import com.payana.routing.domain.RoutePlan;
import com.payana.routing.service.ShortestPathService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/routes")
public class RouteController {
    private final ShortestPathService service;

    public RouteController(ShortestPathService service) { this.service = service; }

    @GetMapping("/shortest")
    public ResponseEntity<?> shortest(@RequestParam String from, @RequestParam String to) {
        try {
            RoutePlan plan = service.shortestPath(from, to);
            return ResponseEntity.ok(plan);
        } catch (IllegalArgumentException error) {
            return ResponseEntity.badRequest().body(java.util.Map.of("error", error.getMessage()));
        }
    }

    @GetMapping("/health")
    public java.util.Map<String, String> health() {
        return java.util.Map.of("service", "payana-routing-api", "status", "ok", "algorithm", "Dijkstra");
    }
}
