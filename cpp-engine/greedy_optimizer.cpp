#include "greedy_optimizer.h"
#include "dijkstra.h"
#include <algorithm>
#include <cmath>
#include <limits>
#include <numeric>

// COVERAGE_RADIUS is used inside cost_function.cpp
// ---------------------------------------------------------------------------
// Main greedy optimizer
// ---------------------------------------------------------------------------
OptimizationResult runGreedyOptimizer(const Graph &graph, int k,
                                      double capacity,
                                      const CostWeights &weights,
                                      const std::vector<int> &candidateNodes) {
  int n = graph.nodeCount;
  OptimizationResult result;
  result.totalCost = 0.0;

  if (n == 0 || k <= 0)
    return result;

  // Use candidateNodes if provided, else all nodes
  std::vector<int> evalCandidates;
  std::vector<std::vector<double>> distMatrix;
  
  if (candidateNodes.empty()) {
      for (int i = 0; i < n; i++) evalCandidates.push_back(i);
      distMatrix = allPairsShortestPaths(graph);
  } else {
      evalCandidates = candidateNodes;
      distMatrix = candidateShortestPaths(graph, candidateNodes);
  }

  // Track unserved demand per node
  std::vector<double> unservedDemand(n);
  for (int i = 0; i < n; i++)
    unservedDemand[i] = graph.nodes[i].demand;

  // Which nodes have been selected as station locations
  std::vector<bool> isStation(n, false);

  // -----------------------------------------------------------------------
  // Greedy selection loop (Utility Maximization)
  // -----------------------------------------------------------------------
  for (int round = 0; round < k && round < n; round++) {

    int bestNode = -1;
    double bestUtility =
        -std::numeric_limits<double>::max(); // clustering penalty could make
                                             // this negative
    StationUtility bestSc;

    // --- Evaluate every candidate ---
    for (int candidate : evalCandidates) {
      if (candidate < 0 || candidate >= n) continue;
      if (isStation[candidate])
        continue;

      // Build list of distances from this candidate to each existing station
      std::vector<double> placedDists;
      for (const auto &s : result.stations) {
        placedDists.push_back(distMatrix[candidate][s.nodeId]);
      }

      StationUtility sc =
          computeStationUtility(graph, candidate, distMatrix[candidate],
                                capacity, unservedDemand, placedDists, weights);

      if (sc.totalUtility > bestUtility) {
        bestUtility = sc.totalUtility;
        bestNode = candidate;
        bestSc = sc;
      }
    }

    if (bestNode == -1)
      break;

    // --- Place the station at bestNode ---
    isStation[bestNode] = true;

    // --- Deduct the served demand ---
    for (int i = 0; i < n; i++) {
      unservedDemand[i] -= bestSc.servedDemandPerNode[i];
      if (unservedDemand[i] < 0)
        unservedDemand[i] = 0.0;
    }

    PlacedStation ps;
    ps.nodeId = graph.nodes[bestNode].id;
    ps.nodeName = graph.nodes[bestNode].name;
    ps.nodeType = graph.nodes[bestNode].type;
    ps.lat = graph.nodes[bestNode].lat;
    ps.lon = graph.nodes[bestNode].lon;
    // Keep costScore name for UI compatibility, but it represents utility now
    ps.costScore = bestUtility;
    ps.demandCovered = bestSc.demandServed;
    ps.stationLoad = bestSc.demandServed;
    ps.capacityUsedPct =
        (capacity > 0) ? (bestSc.demandServed / capacity * 100.0) : 0.0;
    ps.avgDistToNode = bestSc.avgDist;

    result.stations.push_back(ps);
    result.totalCost += bestUtility; // Represents Total Utility now
  }

  // -----------------------------------------------------------------------
  // Final analytics: coverage, avg distance (nearest-station, all nodes)
  // -----------------------------------------------------------------------
  double totalDemandCity = 0.0;
  double totalDemandServed = 0.0;
  double sumNearestDist = 0.0;
  int coveredNodesCount = 0;

  for (int i = 0; i < n; i++) {
    double demand = graph.nodes[i].demand;
    totalDemandCity += demand;

    double served = demand - unservedDemand[i];
    if (served > 0) {
      totalDemandServed += served;

      // find nearest station for avg distance
      double nearestDist = INF;
      for (const auto &station : result.stations) {
        double d = distMatrix[station.nodeId][i];
        if (d < nearestDist)
          nearestDist = d;
      }
      if (nearestDist < INF) {
        sumNearestDist += nearestDist;
        coveredNodesCount++;
      }
    }
  }

  result.coveragePercent = (totalDemandCity > 0)
                               ? (totalDemandServed / totalDemandCity) * 100.0
                               : 0.0;
  result.avgDistance =
      (coveredNodesCount > 0) ? (sumNearestDist / coveredNodesCount) : 0.0;
  result.totalDemandServed = totalDemandServed;

  return result;
}
