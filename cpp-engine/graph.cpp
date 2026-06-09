#include "graph.h"
#include <iostream>
#include <stdexcept>

// Simple JSON parsing helpers — we keep this minimal to avoid external dependencies
// The JSON we receive from Node.js is structured and predictable

// Helper: extract a string value from a simple JSON key
// e.g. "name": "City Hall" -> returns "City Hall"
static std::string extractStr(const std::string& json, const std::string& key) {
    std::string search = "\"" + key + "\"";
    size_t pos = json.find(search);
    if (pos == std::string::npos) return "";
    pos = json.find(':', pos) + 1;
    while (pos < json.size() && (json[pos] == ' ' || json[pos] == '"')) pos++;
    size_t end = json.find('"', pos);
    if (end == std::string::npos) return "";
    return json.substr(pos, end - pos);
}

// Helper: extract a numeric value from JSON
static double extractNum(const std::string& json, const std::string& key) {
    std::string search = "\"" + key + "\"";
    size_t pos = json.find(search);
    if (pos == std::string::npos) return 0.0;
    pos = json.find(':', pos) + 1;
    while (pos < json.size() && json[pos] == ' ') pos++;
    return std::stod(json.substr(pos));
}

Graph::Graph() : nodeCount(0) {}

void Graph::addNode(int id, const std::string& name, const std::string& type,
                    double demand, double lat, double lon) {
    Node n;
    n.id = id;
    n.name = name;
    n.type = type;
    n.demand = demand;
    n.lat = lat;
    n.lon = lon;
    nodes.push_back(n);
    nodeCount++;
}

void Graph::addEdge(int from, int to, double distance) {
    if (from < 0 || from >= nodeCount || to < 0 || to >= nodeCount) {
        return; // ignore invalid edges
    }
    // Undirected road — add in both directions
    nodes[from].neighbors.push_back({to, distance});
    nodes[to].neighbors.push_back({from, distance});
}

// We rely on the Node.js side to pass a clean JSON structure.
// Format expected:
// {
//   "nodes": [ { "id":0, "name":"...", "type":"...", "demand":200, "lat":28.6, "lon":77.2 }, ... ],
//   "edges": [ { "from":0, "to":1, "distance":1.5 }, ... ]
// }
bool Graph::loadFromJSON(const std::string& jsonStr) {
    try {
        // --- Parse nodes ---
        size_t nodesStart = jsonStr.find("\"nodes\"");
        if (nodesStart == std::string::npos) return false;

        size_t arrStart = jsonStr.find('[', nodesStart);
        size_t arrEnd = jsonStr.find(']', arrStart);
        std::string nodesArr = jsonStr.substr(arrStart + 1, arrEnd - arrStart - 1);

        // Split by '}' to get individual node objects
        size_t cur = 0;
        while (cur < nodesArr.size()) {
            size_t objStart = nodesArr.find('{', cur);
            if (objStart == std::string::npos) break;
            size_t objEnd = nodesArr.find('}', objStart);
            if (objEnd == std::string::npos) break;

            std::string obj = nodesArr.substr(objStart, objEnd - objStart + 1);

            int id = (int)extractNum(obj, "id");
            std::string name = extractStr(obj, "name");
            std::string type = extractStr(obj, "type");
            double demand = extractNum(obj, "demand");
            double lat = extractNum(obj, "lat");
            double lon = extractNum(obj, "lon");

            addNode(id, name, type, demand, lat, lon);
            cur = objEnd + 1;
        }

        // --- Parse edges ---
        size_t edgesStart = jsonStr.find("\"edges\"");
        if (edgesStart == std::string::npos) return true; // no edges is fine

        arrStart = jsonStr.find('[', edgesStart);
        arrEnd = jsonStr.find(']', arrStart);
        std::string edgesArr = jsonStr.substr(arrStart + 1, arrEnd - arrStart - 1);

        cur = 0;
        while (cur < edgesArr.size()) {
            size_t objStart = edgesArr.find('{', cur);
            if (objStart == std::string::npos) break;
            size_t objEnd = edgesArr.find('}', objStart);
            if (objEnd == std::string::npos) break;

            std::string obj = edgesArr.substr(objStart, objEnd - objStart + 1);
            int from = (int)extractNum(obj, "from");
            int to = (int)extractNum(obj, "to");
            double dist = extractNum(obj, "distance");

            addEdge(from, to, dist);
            cur = objEnd + 1;
        }

        return true;
    } catch (...) {
        std::cerr << "Error parsing graph JSON\n";
        return false;
    }
}
