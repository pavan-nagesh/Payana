package com.payana.service;

import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class KnowledgeService {
    private final List<Entry> entries = List.of(
        new Entry("BMTC routes operate across Bengaluru with regular, Vajra and airport services.", "bmtc bus route stop airport"),
        new Entry("Namma Metro connects major corridors through Purple and Green line stations.", "metro train station purple green"),
        new Entry("Kempegowda International Airport is served by Vayu Vajra airport buses.", "airport flight vayu vajra"),
        new Entry("Payana can combine walking, bus and train legs into one journey.", "journey route walking transfer")
    );

    public Answer answer(String question) {
        String query = question == null ? "" : question.toLowerCase(java.util.Locale.ROOT);
        Entry best = entries.stream().max((a, b) -> Integer.compare(score(query, a.tags()), score(query, b.tags())))
            .orElse(entries.getFirst());
        return new Answer(best.text(), Math.min(0.99, 0.55 + score(query, best.tags()) * 0.1), "local-keyword-rag");
    }

    private int score(String query, String tags) {
        int total = 0;
        for (String word : tags.split(" ")) if (query.contains(word)) total++;
        return total;
    }

    private record Entry(String text, String tags) {}
    public record Answer(String answer, double confidence, String source) {}
}
