package com.payana.routing.domain;

import java.util.Objects;

public final class Stop {
    private final String id;
    private final String name;

    public Stop(String id, String name) {
        this.id = Objects.requireNonNull(id, "id");
        this.name = Objects.requireNonNull(name, "name");
    }

    public String id() { return id; }
    public String name() { return name; }
}
