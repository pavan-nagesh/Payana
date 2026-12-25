package com.payana.routing.domain;

import java.util.Objects;

public final class RouteLeg {
    private final Stop from;
    private final Stop to;
    private final TransportMode mode;
    private final int minutes;

    public RouteLeg(Stop from, Stop to, TransportMode mode, int minutes) {
        if (minutes < 0) throw new IllegalArgumentException("minutes must be non-negative");
        this.from = Objects.requireNonNull(from, "from");
        this.to = Objects.requireNonNull(to, "to");
        this.mode = Objects.requireNonNull(mode, "mode");
        this.minutes = minutes;
    }

    public Stop from() { return from; }
    public Stop to() { return to; }
    public TransportMode mode() { return mode; }
    public int minutes() { return minutes; }
}
