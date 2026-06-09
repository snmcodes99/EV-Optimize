#pragma once
#include "cost_function.h"
#include "graph.h"
#include <string>
#include <vector>

// ---------------------------------------------------------------------------
// Result of placing a single station
// ---------------------------------------------------------------------------
struct PlacedStation {
  int nodeId;
  std::string nodeName;
  std::string nodeType;
  double lat;
  double lon;
  double
      costScore; // optimizer's internal cost score (lower = better placement)
  double demandCovered;   // total demand from nodes assigned to this station
                          // (nearest-station)
  double avgDistToNode;   // avg road distance from this station to its assigned
                          // nodes
  double stationLoad;     // same as demandCovered (alias for clarity in output)
  double capacityUsedPct; // (demandCovered / capacity) * 100
};

// ---------------------------------------------------------------------------
// Final output of the full optimization run
// ---------------------------------------------------------------------------
struct OptimizationResult {
  std::vector<PlacedStation> stations;
  double coveragePercent; // % of total city demand within COVERAGE_RADIUS km of
                          // a station
  double avgDistance; // avg dist from every node to its nearest placed station
  double totalDemandServed; // sum of demand in nodes covered within
                            // COVERAGE_RADIUS
  double totalCost;         // combined greedy cost score
};

// ---------------------------------------------------------------------------
// Greedy optimizer: select k best station locations.
//
// Improved algorithm (vs original):
//   Round 0:
//     - All nodes are "uncovered"
//     - For each candidate, compute cost treating ALL uncovered nodes as
//     assigned
//     - Pick best → place station → claim nearest nodes as covered
//
//   Round r (r > 0):
//     - Re-run nearest-station assignment: each uncovered node belongs to
//       whichever *existing* station is closest OR the candidate being
//       evaluated
//     - Candidate's cost uses only the nodes it would newly claim
//     - Clustering penalty added based on distance to already-placed stations
//     - Pick best → place station → update covered set
//
// This ensures:
//   1. Later stations target genuinely uncovered demand
//   2. demandCovered per station reflects actual nearest-station assignment
//   3. Stations are gently penalized for clustering near existing ones
// ---------------------------------------------------------------------------
OptimizationResult
runGreedyOptimizer(const Graph &graph,
                   int k,           // number of stations to place
                   double capacity, // station capacity in EV/day
                   const CostWeights &weights = CostWeights{},
                   const std::vector<int> &candidateNodes = {});
