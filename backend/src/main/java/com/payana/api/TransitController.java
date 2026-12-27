package com.payana.api;

import com.payana.model.JourneyRequest;
import com.payana.service.RoutePlannerService;
import com.payana.service.TransitService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class TransitController {
    private final TransitService transit;
    private final RoutePlannerService routes;

    public TransitController(TransitService transit, RoutePlannerService routes) {
        this.transit = transit;
        this.routes = routes;
    }

    @GetMapping("/stops")
    public Object stops() { return transit.stops(); }

    @GetMapping("/nearby")
    public org.springframework.http.ResponseEntity<?> nearby(@RequestParam double lat, @RequestParam double lon,
        @RequestParam(defaultValue = "3") double radiusKm) {
        if (!Double.isFinite(lat) || lat < -90 || lat > 90
            || !Double.isFinite(lon) || lon < -180 || lon > 180) {
            return org.springframework.http.ResponseEntity.badRequest()
                .body(java.util.Map.of("error", "Invalid latitude or longitude."));
        }
        if (!Double.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 200) {
            return org.springframework.http.ResponseEntity.badRequest()
                .body(java.util.Map.of("error", "radiusKm must be between 0 and 200."));
        }
        return org.springframework.http.ResponseEntity.ok(transit.nearby(lat, lon, radiusKm));
    }

    @PostMapping("/journeys")
    public Object journeys(@Valid @RequestBody JourneyRequest request) {
        return routes.plan(request.from(), request.to(), request.mode());
    }
}
