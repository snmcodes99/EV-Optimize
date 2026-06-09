#pragma once
#include "graph.h"
#include <vector>
#include <string>

// ---------------------------------------------------------------------------
// Cost Function Weights — configurable from Node.js via JSON input
// ---------------------------------------------------------------------------
struct CostWeights {
    double overloadPenaltyWeight = 10.0;  // penalty per unit of station overload
    double waitingPenaltyWeight  = 5.0;   // penalty for high demand-to-capacity ratio
    double clusteringPenaltyWeight = 50.0; // soft penalty for placing near existing stations
};

// ---------------------------------------------------------------------------
// Breakdown of utility components
// ---------------------------------------------------------------------------
struct StationUtility {
    double baseUtility;       // sum of (servedDemand / (1 + dist))
    double clusteringPenalty; // penalty for proximity to existing stations
    double totalUtility;      // baseUtility - clusteringPenalty
    double demandServed;      // strictly capped at capacity
    double avgDist;           // weighted average distance of served demand
    std::vector<double> servedDemandPerNode; // how much demand this candidate serves per node
};

// ---------------------------------------------------------------------------
// Compute the utility of placing a station at `stationNode`.
//
//   - `unservedDemand`: vector of currently unserved demand for each node.
//   - `placedStationDists`: for each already-placed station, the distance
//     from this candidate to that station (used for clustering penalty).
//
// distFromStation[i] = shortest road distance from stationNode to node i.
// ---------------------------------------------------------------------------
StationUtility computeStationUtility(
    const Graph& graph,
    int stationNode,
    const std::vector<double>& distFromStation,
    double capacity,
    const std::vector<double>& unservedDemand,
    const std::vector<double>& placedStationDists,
    const CostWeights& weights = CostWeights{}
);
