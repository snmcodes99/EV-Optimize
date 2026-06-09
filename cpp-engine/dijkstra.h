#pragma once
#include "graph.h"
#include <vector>

// Dijkstra module — finds shortest paths from a source node to all other nodes.
// We use the standard priority queue (min-heap) approach.
// Time complexity: O((V + E) log V)

const double INF = 1e18; // represents "unreachable"

// Run Dijkstra from a single source node.
// Returns a vector where dist[i] = shortest distance from source to node i.
// If a node is unreachable, its distance stays at INF.
std::vector<double> dijkstra(const Graph &graph, int source);

// Convenience: compute all-pairs shortest paths.
// Returns a 2D matrix where result[i][j] = shortest distance from i to j.
// Used by the cost function to evaluate station placement.
std::vector<std::vector<double>> allPairsShortestPaths(const Graph &graph);

std::vector<std::vector<double>> candidateShortestPaths(const Graph& graph, const std::vector<int>& candidateNodes);
