#include "payana_graph.h"
#include <limits.h>
#include <stdbool.h>
#include <stdlib.h>

int payana_dijkstra(const PayanaGraph *graph, int source, int target) {
    if (!graph || graph->node_count <= 0 || (graph->edge_count > 0 && !graph->edges)
        || source < 0 || target < 0 || source >= graph->node_count || target >= graph->node_count) return -1;
    int *distance = malloc((size_t)graph->node_count * sizeof(*distance));
    bool *visited = calloc((size_t)graph->node_count, sizeof(*visited));
    if (!distance || !visited) { free(distance); free(visited); return -1; }
    for (int i = 0; i < graph->node_count; i++) distance[i] = INT_MAX;
    distance[source] = 0;
    for (int step = 0; step < graph->node_count; step++) {
        int current = -1;
        for (int node = 0; node < graph->node_count; node++)
            if (!visited[node] && distance[node] != INT_MAX && (current < 0 || distance[node] < distance[current])) current = node;
        if (current < 0) break;
        if (current == target) break;
        visited[current] = true;
        for (size_t i = 0; i < graph->edge_count; i++) {
            const PayanaEdge edge = graph->edges[i];
            if (edge.from == current && edge.to >= 0 && edge.to < graph->node_count
                && edge.minutes >= 0 && distance[current] <= INT_MAX - edge.minutes) {
                int candidate = distance[current] + edge.minutes;
                if (candidate < distance[edge.to]) distance[edge.to] = candidate;
            }
        }
    }
    int result = distance[target] == INT_MAX ? -1 : distance[target];
    free(distance); free(visited); return result;
}
