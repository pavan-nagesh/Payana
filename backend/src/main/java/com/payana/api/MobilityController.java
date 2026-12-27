package com.payana.api;

import com.payana.service.BmtcNetworkDataService;
import com.payana.service.BmtcRealtimeService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class MobilityController {
    private final BmtcRealtimeService realtime;
    private final BmtcNetworkDataService network;

    public MobilityController(BmtcRealtimeService realtime, BmtcNetworkDataService network) {
        this.realtime = realtime;
        this.network = network;
    }

    @GetMapping("/realtime/buses")
    public Map<String, Object> realtimeBuses() { return realtime.vehicles(); }

    /** Compatibility route used by the current browser client. */
    @GetMapping("/v1/tracking/bmtc/vehicles")
    public Map<String, Object> trackingVehicles() {
        Map<String, Object> feed = new java.util.LinkedHashMap<>(realtime.vehicles());
        Object rawVehicles = feed.get("vehicles");
        if (rawVehicles instanceof List<?> vehicles) {
            long now = System.currentTimeMillis() / 1000;
            feed.put("timestampEpochSeconds", number(feed.get("feedTime")));
            List<Map<String, Object>> normalized = vehicles.stream()
                .filter(Map.class::isInstance)
                .map(item -> {
                    Map<?, ?> source = (Map<?, ?>) item;
                    Map<String, Object> vehicle = new java.util.LinkedHashMap<>();
                    String id = String.valueOf(source.get("id") == null ? "unknown" : source.get("id"));
                    long timestamp = number(source.get("timestamp"));
                    vehicle.put("vehicleNumber", id);
                    vehicle.put("routeKey", source.get("routeId") == null ? "" : source.get("routeId"));
                    vehicle.put("latitude", source.get("latitude") == null ? 0 : source.get("latitude"));
                    vehicle.put("longitude", source.get("longitude") == null ? 0 : source.get("longitude"));
                    vehicle.put("headingDegrees", source.get("bearing") == null ? 0 : source.get("bearing"));
                    vehicle.put("timestampEpochSeconds", timestamp);
                    vehicle.put("ageSeconds", timestamp > 0 ? Math.max(0, now - timestamp) : 0);
                    return vehicle;
                }).toList();
            feed.put("vehicles", normalized);
        }
        return feed;
    }

    @GetMapping("/v1/tracking/bmtc/status")
    public Map<String, Object> trackingStatus() { return realtime.status(); }

    private static long number(Object value) {
        return value instanceof Number number ? number.longValue() : 0;
    }

    @GetMapping("/realtime/status")
    public Map<String, Object> realtimeStatus() { return realtime.status(); }

    @GetMapping("/bmtc/data/{dataset}")
    public org.springframework.http.ResponseEntity<?> bmtcData(@PathVariable String dataset) {
        try {
            return org.springframework.http.ResponseEntity.ok(network.get(dataset));
        } catch (IllegalArgumentException error) {
            return org.springframework.http.ResponseEntity.badRequest().body(Map.of("error", error.getMessage()));
        } catch (IllegalStateException error) {
            return org.springframework.http.ResponseEntity.status(503).body(Map.of("error", error.getMessage()));
        }
    }

    @GetMapping("/trains")
    public Object trains(@RequestParam(defaultValue = "Bengaluru") String station) {
        return Map.of("station", station, "source", "railway-provider-required", "live", false,
            "trains", List.of(), "message", "Connect an authorized railway feed for live running status.");
    }

    @GetMapping("/flights")
    public Object flights(@RequestParam(defaultValue = "BLR") String airport) {
        return Map.of("airport", airport, "source", "flight-provider-required", "live", false,
            "arrivals", List.of(), "departures", List.of(),
            "message", "Connect an authorized aviation feed for live aircraft positions.");
    }

    @PostMapping("/rides/quotes")
    public Object rides(@RequestBody(required = false) Map<String, String> request) {
        Map<String, String> payload = request == null ? Map.of() : request;
        String from = nonBlankOrDefault(payload.get("from"), "current location");
        String to = nonBlankOrDefault(payload.get("to"), "destination");
        return Map.of("from", from, "to", to, "source", "ride-provider-required", "live", false,
            "quotes", List.of(), "message", "Connect approved ride-partner APIs for live ETA and fare quotes.");
    }

    private static String nonBlankOrDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }
}
