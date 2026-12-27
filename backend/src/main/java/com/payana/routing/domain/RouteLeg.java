package com.payana.routing.domain;

import java.util.Objects;

public record RouteLeg(Stop from, Stop to, TransportMode mode, int minutes) {
    public RouteLeg {
        if (minutes < 0) throw new IllegalArgumentException("minutes must be non-negative");
        Objects.requireNonNull(from, "from");
        Objects.requireNonNull(to, "to");
        Objects.requireNonNull(mode, "mode");
    }
}
