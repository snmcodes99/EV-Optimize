#include "dijkstra.h"
#include <queue>
#include <vector>

// Standard Dijkstra with a min-heap.
// We use pair<double, int> where first = distance, second = node id.
// The priority queue gives us the unvisited node with the smallest known
// distance.
std::vector<double> dijkstra(const Graph &graph, int source) {
  int n = graph.nodeCount;

  // Start with all distances as infinity
  std::vector<double> dist(n, INF);
  dist[source] = 0.0;

  // Min-heap: (distance, nodeId)
  // C++ priority_queue is a max-heap by default, so we negate
  // OR use greater<> to flip it to min-heap
  std::priority_queue<std::pair<double, int>,
                      std::vector<std::pair<double, int>>,
                      std::greater<std::pair<double, int>>>
      pq;

  pq.push({0.0, source});

  while (!pq.empty()) {
    auto [currentDist, u] = pq.top();
    pq.pop();

    // If we already found a better path, skip this one
    if (currentDist > dist[u])
      continue;

    // Relax all neighbors
    for (const Edge &edge : graph.nodes[u].neighbors) {
      int v = edge.to;
      double newDist = dist[u] + edge.distance;

      if (newDist < dist[v]) {
        dist[v] = newDist;
        pq.push({newDist, v});
      }
    }
  }

  return dist;
}

// Run Dijkstra from every node — gives us the full distance matrix.
// This is O(V * (V + E) log V) which is acceptable for city-scale graphs.
std::vector<std::vector<double>> allPairsShortestPaths(const Graph &graph) {
  int n = graph.nodeCount;
  std::vector<std::vector<double>> distMatrix(n);

  for (int i = 0; i < n; i++) {
    distMatrix[i] = dijkstra(graph, i);
  }

  return distMatrix;
}

std::vector<std::vector<double>> candidateShortestPaths(const Graph& graph, const std::vector<int>& candidateNodes) {
    int n = graph.nodeCount;
    std::vector<std::vector<double>> distMatrix(n);
    for (int candidate : candidateNodes) {
        if (candidate >= 0 && candidate < n) {
            distMatrix[candidate] = dijkstra(graph, candidate);
        }
    }
    return distMatrix;
}
