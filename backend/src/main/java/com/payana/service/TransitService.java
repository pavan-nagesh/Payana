package com.payana.service;

import com.payana.model.TransitStop;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TransitService {
    private final List<TransitStop> stops = List.of(
        new TransitStop("majestic", "Kempegowda Bus Station", 12.9767, 77.5713, "bus"),
        new TransitStop("silk-board", "Silk Board", 12.9173, 77.6228, "bus"),
        new TransitStop("ypr", "Yeshwanthpur", 13.0285, 77.5547, "train"),
        new TransitStop("airport", "Kempegowda International Airport", 13.1986, 77.7066, "flight")
    );

    public List<TransitStop> stops() { return stops; }

    public List<TransitStop> nearby(double latitude, double longitude, double radiusKm) {
        return stops.stream()
            .filter(stop -> distanceKm(latitude, longitude, stop.latitude(), stop.longitude()) <= radiusKm)
            .toList();
    }

    private double distanceKm(double aLat, double aLon, double bLat, double bLon) {
        double dLat = Math.toRadians(bLat - aLat);
        double dLon = Math.toRadians(bLon - aLon);
        double x = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(aLat)) * Math.cos(Math.toRadians(bLat))
            * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
    }
}
