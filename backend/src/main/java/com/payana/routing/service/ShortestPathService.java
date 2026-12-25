package com.payana.routing.service;

import com.payana.routing.domain.RouteLeg;
import com.payana.routing.domain.RoutePlan;
import com.payana.routing.domain.Stop;
import com.payana.routing.domain.TransportMode;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

@Service
public class ShortestPathService {
    private record Edge(String to, TransportMode mode, int minutes) {}
    private record State(String id, int distance) {}

    private final Map<String, Stop> stops = Map.of(
        "majestic", new Stop("majestic", "Majestic"),
        "rvitm", new Stop("rvitm", "RV Institute of Technology and Management"),
        "jayanagar", new Stop("jayanagar", "Jayanagar")
    );

    private final Map<String, List<Edge>> graph = Map.of(
        "majestic", List.of(new Edge("jayanagar", TransportMode.METRO, 12), new Edge("rvitm", TransportMode.BUS, 34)),
        "jayanagar", List.of(new Edge("majestic", TransportMode.METRO, 12), new Edge("rvitm", TransportMode.BUS, 22)),
        "rvitm", List.of(new Edge("jayanagar", TransportMode.BUS, 22), new Edge("majestic", TransportMode.BUS, 34))
    );

    public RoutePlan shortestPath(String from, String to) {
        String source = normalize(from);
        String target = normalize(to);
        if (!stops.containsKey(source) || !stops.containsKey(target)) {
            throw new IllegalArgumentException("Unknown stop. Try majestic, jayanagar, or rvitm.");
        }
        Map<String, Integer> distances = new HashMap<>();
        Map<String, String> previous = new HashMap<>();
        Map<String, Edge> previousEdge = new HashMap<>();
        PriorityQueue<State> queue = new PriorityQueue<>(Comparator.comparingInt(State::distance));
        distances.put(source, 0);
        queue.add(new State(source, 0));
        while (!queue.isEmpty()) {
            State current = queue.poll();
            if (current.distance() != distances.getOrDefault(current.id(), Integer.MAX_VALUE)) continue;
            if (current.id().equals(target)) break;
            for (Edge edge : graph.getOrDefault(current.id(), List.of())) {
                int nextDistance = current.distance() + edge.minutes();
                if (nextDistance < distances.getOrDefault(edge.to(), Integer.MAX_VALUE)) {
                    distances.put(edge.to(), nextDistance);
                    previous.put(edge.to(), current.id());
                    previousEdge.put(edge.to(), edge);
                    queue.add(new State(edge.to(), nextDistance));
                }
            }
        }
        if (!distances.containsKey(target)) throw new IllegalArgumentException("No route found");
        List<RouteLeg> legs = new ArrayList<>();
        for (String cursor = target; !cursor.equals(source); cursor = previous.get(cursor)) {
            Edge edge = previousEdge.get(cursor);
            legs.add(new RouteLeg(stops.get(previous.get(cursor)), stops.get(cursor), edge.mode(), edge.minutes()));
        }
        java.util.Collections.reverse(legs);
        return new RoutePlan(legs, distances.get(target));
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase().replace(' ', '-');
    }
}
