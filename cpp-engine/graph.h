#pragma once
#include <vector>
#include <string>

// Represents a single road connection between two nodes
struct Edge {
    int to;
    double distance; // in kilometers
};

// Represents a location in the city (intersection, area, etc.)
struct Node {
    int id;
    std::string name;
    std::string type;   // "mall", "college", "hospital", "residential", "intersection"
    double demand;      // EV demand in vehicles/day
    double lat;         // latitude for map display
    double lon;         // longitude
    std::vector<Edge> neighbors;
};

// The city graph — adjacency list representation
class Graph {
public:
    std::vector<Node> nodes;
    int nodeCount;

    Graph();

    void addNode(int id, const std::string& name, const std::string& type,
                 double demand, double lat, double lon);

    void addEdge(int from, int to, double distance);

    // Load graph from a JSON string (passed from Node.js)
    bool loadFromJSON(const std::string& jsonStr);

    int size() const { return (int)nodes.size(); }
};
