package com.payana.routing.domain;

import java.util.Objects;

public record Stop(String id, String name) {
    public Stop {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(name, "name");
    }
}
