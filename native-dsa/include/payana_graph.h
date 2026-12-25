#ifndef PAYANA_GRAPH_H
#define PAYANA_GRAPH_H

#include <stddef.h>

typedef struct {
    int from;
    int to;
    int minutes;
} PayanaEdge;

typedef struct {
    int node_count;
    const PayanaEdge *edges;
    size_t edge_count;
} PayanaGraph;

/* Returns the shortest travel time in minutes, or -1 when no path exists. */
int payana_dijkstra(const PayanaGraph *graph, int source, int target);

#endif
