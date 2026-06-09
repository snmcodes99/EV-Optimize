// EV Charging Station Optimizer — C++ Engine
// ============================================
// Entry point. Node.js launches this executable, sends JSON via stdin,
// reads the result JSON from stdout.
//
// Input JSON format:
// {
//   "k": 3,
//   "capacity": 200,
//   "weights": {
//     "overloadPenaltyWeight": 10.0,
//     "waitingPenaltyWeight": 5.0,
//     "clusteringPenaltyWeight": 50.0
//   },
//   "graph": {
//     "nodes": [...],
//     "edges": [...]
//   }
// }
//
// Output JSON format:
// {
//   "stations": [
//     {
//       "nodeId": 2, "name": "...", "type": "...",
//       "lat": ..., "lon": ...,
//       "costScore": ..., "demandCovered": ...,
//       "avgDistToNode": ..., "stationLoad": ..., "capacityUsedPct": ...
//     }
//   ],
//   "coveragePercent": 87.5,
//   "avgDistance": 2.3,
//   "totalDemandServed": 4200,
//   "totalCost": 18500
// }

#include "cost_function.h"
#include "dijkstra.h"
#include "graph.h"
#include "greedy_optimizer.h"
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>

// Simple helper to extract a number from the top-level JSON
static double topLevelNum(const std::string &json, const std::string &key) {
  std::string search = "\"" + key + "\"";
  size_t pos = json.find(search);
  if (pos == std::string::npos)
    return 0.0;
  pos = json.find(':', pos) + 1;
  while (pos < json.size() && json[pos] == ' ')
    pos++;
  try {
    return std::stod(json.substr(pos));
  } catch (...) {
    return 0.0;
  }
}

// Extract the "graph" sub-object from the input JSON
static std::string extractGraphJSON(const std::string &json) {
  size_t pos = json.find("\"graph\"");
  if (pos == std::string::npos)
    return "{}";
  pos = json.find('{', pos);
  int depth = 0;
  size_t start = pos;
  while (pos < json.size()) {
    if (json[pos] == '{')
      depth++;
    else if (json[pos] == '}') {
      depth--;
      if (depth == 0)
        return json.substr(start, pos - start + 1);
    }
    pos++;
  }
  return "{}";
}

// Extract weights object, falling back to defaults
static CostWeights extractWeights(const std::string &json) {
  CostWeights w;
  size_t pos = json.find("\"weights\"");
  if (pos == std::string::npos)
    return w;
  size_t braceStart = json.find('{', pos);
  size_t braceEnd = json.find('}', braceStart);
  if (braceStart == std::string::npos)
    return w;
  std::string obj = json.substr(braceStart, braceEnd - braceStart + 1);

  auto getW = [&](const std::string &key, double def) -> double {
    std::string k = "\"" + key + "\"";
    size_t p = obj.find(k);
    if (p == std::string::npos)
      return def;
    p = obj.find(':', p) + 1;
    while (p < obj.size() && obj[p] == ' ')
      p++;
    try {
      return std::stod(obj.substr(p));
    } catch (...) {
      return def;
    }
  };

  w.overloadPenaltyWeight = getW("overloadPenaltyWeight", 10.0);
  w.waitingPenaltyWeight = getW("waitingPenaltyWeight", 5.0);
  w.clusteringPenaltyWeight = getW("clusteringPenaltyWeight", 50.0);
  return w;
}

// Extract array of numbers from a given key in the JSON
static std::vector<int> extractIntArray(const std::string& json, const std::string& key) {
    std::vector<int> result;
    std::string search = "\"" + key + "\"";
    size_t pos = json.find(search);
    if (pos == std::string::npos) return result;
    
    pos = json.find('[', pos);
    if (pos == std::string::npos) return result;
    
    size_t endPos = json.find(']', pos);
    if (endPos == std::string::npos) return result;
    
    std::string arrayStr = json.substr(pos + 1, endPos - pos - 1);
    std::stringstream ss(arrayStr);
    std::string token;
    while (std::getline(ss, token, ',')) {
        try {
            result.push_back(std::stoi(token));
        } catch(...) {}
    }
    return result;
}

// Escape a string for JSON output
static std::string jsonEscape(const std::string &s) {
  std::string out;
  for (char c : s) {
    if (c == '"')
      out += "\\\"";
    else if (c == '\\')
      out += "\\\\";
    else
      out += c;
  }
  return out;
}

// Build the output JSON from the optimization result
static std::string buildOutputJSON(const OptimizationResult &res) {
  std::ostringstream out;
  out << std::fixed << std::setprecision(4);

  out << "{\n";
  out << "  \"stations\": [\n";
  for (size_t i = 0; i < res.stations.size(); i++) {
    const auto &s = res.stations[i];
    out << "    {\n";
    out << "      \"nodeId\": " << s.nodeId << ",\n";
    out << "      \"name\": \"" << jsonEscape(s.nodeName) << "\",\n";
    out << "      \"type\": \"" << jsonEscape(s.nodeType) << "\",\n";
    out << "      \"lat\": " << s.lat << ",\n";
    out << "      \"lon\": " << s.lon << ",\n";
    out << "      \"costScore\": " << s.costScore << ",\n";
    out << "      \"demandCovered\": " << s.demandCovered << ",\n";
    out << "      \"stationLoad\": " << s.stationLoad << ",\n";
    out << "      \"capacityUsedPct\": " << s.capacityUsedPct << ",\n";
    out << "      \"avgDistToNode\": " << s.avgDistToNode << "\n";
    out << "    }";
    if (i + 1 < res.stations.size())
      out << ",";
    out << "\n";
  }
  out << "  ],\n";
  out << "  \"coveragePercent\": " << res.coveragePercent << ",\n";
  out << "  \"avgDistance\": " << res.avgDistance << ",\n";
  out << "  \"totalDemandServed\": " << res.totalDemandServed << ",\n";
  out << "  \"totalCost\": " << res.totalCost << "\n";
  out << "}\n";

  return out.str();
}

int main() {
  // Read all input from stdin (Node.js pipes the JSON here)
  std::string inputJSON;
  std::string line;
  while (std::getline(std::cin, line)) {
    inputJSON += line + "\n";
  }

  if (inputJSON.empty()) {
    std::cerr << "No input received\n";
    return 1;
  }

  // Parse configuration
  int k = (int)topLevelNum(inputJSON, "k");
  double cap = topLevelNum(inputJSON, "capacity");
  CostWeights w = extractWeights(inputJSON);

  if (k <= 0)
    k = 3;
  if (cap <= 0)
    cap = 200.0;

  // Load graph
  std::string graphJSON = extractGraphJSON(inputJSON);
  Graph graph;
  if (!graph.loadFromJSON(graphJSON)) {
    std::cerr << "Failed to load graph\n";
    return 1;
  }

  if (graph.nodeCount == 0) {
    std::cerr << "Graph has no nodes\n";
    return 1;
  }

  // Parse optional candidateNodes
  std::vector<int> candidateNodes = extractIntArray(inputJSON, "candidateNodes");

  // Run the optimizer
  OptimizationResult result = runGreedyOptimizer(graph, k, cap, w, candidateNodes);

  // Output result as JSON to stdout
  std::cout << buildOutputJSON(result);

  return 0;
}
