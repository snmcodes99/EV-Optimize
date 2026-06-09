#include "cost_function.h"
#include "dijkstra.h"
#include <algorithm>
#include <cmath>
#include <limits>
#include <numeric>

StationUtility computeStationUtility(
    const Graph& graph,
    int stationNode,
    const std::vector<double>& distFromStation,
    double capacity,
    const std::vector<double>& unservedDemand,
    const std::vector<double>& placedStationDists,
    const CostWeights& weights
) {
    StationUtility result{};
    result.servedDemandPerNode.assign(graph.nodeCount, 0.0);
    
    int n = graph.nodeCount;
    double remainingCapacity = capacity > 0 ? capacity : std::numeric_limits<double>::max(); // If capacity is 0/infinite, don't cap
    if (capacity <= 0) remainingCapacity = 999999999.0; // fallback just in case

    // Sort nodes by distance to this candidate
    std::vector<int> sortedNodes(n);
    std::iota(sortedNodes.begin(), sortedNodes.end(), 0);
    std::sort(sortedNodes.begin(), sortedNodes.end(), [&](int a, int b) {
        return distFromStation[a] < distFromStation[b];
    });

    double baseUtility = 0.0;
    double totalDemandServed = 0.0;
    double sumDistWeighted = 0.0;

    // Coverage radius: only serve nodes within this road-distance
    const double COVERAGE_RADIUS = 5.0; // km

    for (int i : sortedNodes) {
        if (remainingCapacity <= 0) break;
        
        double dist = distFromStation[i];
        if (dist > COVERAGE_RADIUS) break; // since it's sorted, all subsequent distances are also > COVERAGE_RADIUS
        
        double available = unservedDemand[i];
        if (available <= 0) continue;

        double serveAmount = std::min(remainingCapacity, available);
        
        remainingCapacity -= serveAmount;
        totalDemandServed += serveAmount;
        sumDistWeighted += serveAmount * dist;
        
        result.servedDemandPerNode[i] = serveAmount;
        
        // Base utility: value serving closer nodes higher
        // Serving 300 demand at 0km = 300 utility
        // Serving 300 demand at 2km = 100 utility
        baseUtility += serveAmount / (1.0 + dist);
    }

    // --- Clustering penalty: soft penalty for proximity to existing stations ---
    double clusteringPenalty = 0.0;
    if (!placedStationDists.empty()) {
        double minDist = *std::min_element(placedStationDists.begin(), placedStationDists.end());
        if (minDist < INF) {
            clusteringPenalty = weights.clusteringPenaltyWeight / (1.0 + minDist);
        }
    }

    result.baseUtility = baseUtility;
    result.clusteringPenalty = clusteringPenalty;
    result.totalUtility = baseUtility - clusteringPenalty;
    result.demandServed = totalDemandServed;
    result.avgDist = (totalDemandServed > 0) ? (sumDistWeighted / totalDemandServed) : 0.0;

    return result;
}
