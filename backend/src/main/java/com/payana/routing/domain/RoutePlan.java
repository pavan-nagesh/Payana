package com.payana.routing.domain;

import java.util.List;

public record RoutePlan(List<RouteLeg> legs, int totalMinutes) {
    public RoutePlan {
        legs = List.copyOf(legs);
        if (totalMinutes < 0) throw new IllegalArgumentException("totalMinutes must be non-negative");
    }
}
