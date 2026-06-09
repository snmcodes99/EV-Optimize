# EV Charging Station Placement Optimizer

> A Design and Analysis of Algorithms (DAA) project for determining optimal EV charging station locations across multiple Indian cities using graph theory, Dijkstra's shortest path algorithm, an improved iterative greedy optimizer with clustering penalty, and live OpenStreetMap integration.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Objectives](#objectives)
4. [Technology Stack](#technology-stack)
5. [System Architecture](#system-architecture)
6. [Folder Structure](#folder-structure)
7. [Installation Guide](#installation-guide)
8. [API Documentation](#api-documentation)
9. [Algorithm Explanation](#algorithm-explanation)
10. [UML Diagrams](#uml-diagrams)
11. [Contributors](#contributors)

---

## Project Overview

This system helps urban planners and infrastructure teams decide **where to place EV charging stations** in any city. The city is modeled as a weighted undirected graph where nodes are real locations (malls, colleges, hospitals, metro stations, residential areas) and edges are roads with distances in kilometers.

Two city loading modes are supported:

- **Mode 1 — OpenStreetMap:** Enter any city name (Delhi, Mumbai, Bangalore, Hyderabad, Pune, Chennai, and more). The system fetches the real road network and points of interest from OpenStreetMap via the Overpass API, parses it into a graph, generates EV demand by location type, and stores it in MongoDB.
- **Mode 2 — Saved Datasets:** Load any previously fetched or manually created graph directly from the database.
- **Mode 3 — Manual Candidate Site Selection:** A professional planning workflow where urban planners can click on up to 50 physically feasible map locations (malls, empty lots, intersections) to act as candidate sites. The optimizer then mathematically selects the `k` best locations exclusively from this hand-picked subset.

The optimization engine is written in **C++** and uses **Dijkstra's algorithm** to compute shortest road distances. An improved **iterative greedy algorithm** (based on Utility Maximization) then selects `k` optimal station placements by maximizing served demand while accounting for travel distance, station capacity constraints, and a **spatial clustering penalty** to prevent stations from bunching together.

---

## Problem Statement

Electric vehicle adoption is growing rapidly. However, poor placement of charging stations leads to:

- Long travel distances for EV users
- Station overload in high-demand areas
- Underutilized stations in low-demand zones
- Unnecessary clustering of stations in the same neighborhood
- Increased infrastructure costs

Determining optimal placement is a variant of the **Facility Location Problem**, which is NP-hard in the general case. This project implements a practical greedy approximation that produces good, spatially distributed results efficiently.

---

## Objectives

- Support multiple Indian cities via live OpenStreetMap integration
- Model any city as a weighted graph stored in MongoDB
- Compute all-pairs shortest paths using Dijkstra's algorithm (optimized dynamically based on candidate selections)
- Apply an **iterative greedy** optimization strategy that deducts covered demand between rounds
- Provide a utility function: Demand Covered - Travel Penalty - Spatial Clustering Penalty
- Visualize the city graph and optimization results on an interactive Leaflet map
- Support Manual Candidate Site Selection (node snapping to real road graph)
- Allow manual demand overrides per location
- Track and compare past optimization runs with per-station utilization analytics

---

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React + Vite | User interface |
| Map | Leaflet + OpenStreetMap tiles | City graph visualization |
| Backend | Node.js + Express | REST API + DB + OSM fetch + engine bridge |
| Database | MongoDB + Mongoose | Graph and results storage |
| Optimizer | C++ (g++, C++17) | All optimization logic |
| OSM Data | Overpass API + Nominatim | Live city road network fetch |
| HTTP Client | Axios (backend) | Overpass API + Nominatim requests |
| Communication | child_process (Node.js) | JSON piped via stdin/stdout to C++ |

---

## System Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                     React + Leaflet Frontend                      │
│  Dashboard │ Load City │ Graph Manager │ Optimizer │ History      │
└───────────────────────────┬──────────────────────────────────────┘
                            │ HTTP REST API (axios)
┌───────────────────────────▼──────────────────────────────────────┐
│                   Node.js + Express Backend                       │
│  /api/graphs   — CRUD, seed, demand override                      │
│  /api/osm      — OpenStreetMap fetch + parse + cache              │
│  /api/optimize — spawn C++ engine, save run                       │
└──────────┬──────────────────────────────────────┬────────────────┘
           │ Mongoose                             │ child_process
    ┌──────▼──────┐               ┌───────────────▼──────────────┐
    │   MongoDB   │               │    C++ Optimization Engine    │
    │  graphs     │               │  graph.cpp   — adj. list      │
    │  optRuns    │               │  dijkstra.cpp — min-heap SSSP │
    └─────────────┘               │  cost_function.cpp — scoring  │
                                  │  greedy_optimizer.cpp — k-best│
                                  │  main.cpp — stdin/stdout      │
                                  └──────────────────────────────┘
```

---

## Folder Structure

```
ev-optimizer/
├── cpp-engine/
│   ├── graph.h / graph.cpp              # City graph (adjacency list)
│   ├── dijkstra.h / dijkstra.cpp        # All-pairs shortest path
│   ├── cost_function.h / cost_function.cpp  # Station cost scoring (3 components)
│   ├── greedy_optimizer.h / greedy_optimizer.cpp  # Iterative greedy with clustering penalty
│   ├── main.cpp                         # stdin/stdout bridge, JSON I/O
│   ├── Makefile
│   └── optimizer.exe                    # Pre-built Windows binary
│
├── backend/
│   ├── server.js                        # Express entry point
│   ├── models/index.js                  # Mongoose: Graph + OptimizationRun schemas
│   ├── routes/
│   │   ├── graphs.js                    # Graph CRUD + demand override + seed
│   │   ├── optimize.js                  # Run C++ engine, save history
│   │   └── osm.js                       # POST /osm/fetch, GET /osm/cities
│   └── utils/
│       ├── demandGenerator.js           # Auto demand by OSM location type
│       ├── osmFetcher.js                # Overpass API + Nominatim geocoding
│       ├── osmParser.js                 # OSM JSON → Graph schema converter
│       └── seedData.js                  # Sample Delhi-region graph (15 nodes)
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx                      # Root component + routing
│   │   ├── index.css                    # Full design system + component styles
│   │   ├── components/
│   │   │   ├── Sidebar.jsx              # Navigation sidebar (5 pages)
│   │   │   └── CityMap.jsx              # Leaflet map (nodes, edges, stations)
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx            # Overview + demand distribution chart
│   │   │   ├── CityLoader.jsx           # Mode 1 (OSM) + Mode 2 (Datasets)
│   │   │   ├── GraphManager.jsx         # View nodes + manual demand override
│   │   │   ├── OptimizePage.jsx         # Run optimizer + per-station analytics
│   │   │   └── HistoryPage.jsx          # Past runs with utilization breakdown
│   │   └── utils/api.js                 # Axios client: graphsAPI, optimizeAPI, osmAPI
│   └── vite.config.js
│
└── README.md
```

---

## Installation Guide

### Prerequisites

- Node.js >= 18
- MongoDB running locally (`mongod`)
- g++ with C++17 support (`g++ --version`)

### Step 1: Build the C++ Engine

```bash
cd cpp-engine
g++ -std=c++17 -O2 -Wall -o optimizer.exe main.cpp graph.cpp dijkstra.cpp cost_function.cpp greedy_optimizer.cpp
# Or on Linux/macOS:
# make
```

### Step 2: Start the Backend

```bash
cd backend
npm install
# Create .env file:
echo "MONGO_URL=mongodb://localhost:27017/ev_optimizer" > .env
echo "PORT=3001" >> .env
node server.js
```

### Step 3: Start the Frontend

```bash
cd frontend
npm install
npm run dev
# Opens at http://localhost:5173
```

### Step 4: Load a City

Open the app → click **"Load City"** in the sidebar:

- **OpenStreetMap mode:** Type a city name (e.g. `Mumbai`) or click a preset button → the system fetches and caches the road network automatically
- **Dataset mode:** Select any previously loaded graph from the list

---

## API Documentation

### Graphs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/graphs` | List all saved city graphs |
| GET | `/api/graphs/:id` | Get a specific graph |
| POST | `/api/graphs` | Create a graph manually |
| POST | `/api/graphs/seed` | Load built-in Delhi sample graph |
| PATCH | `/api/graphs/:id/demand` | Override demand for a specific node |

**PATCH /api/graphs/:id/demand — Body:**
```json
{ "nodeId": 2, "demand": 350 }
```

### OpenStreetMap

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/osm/fetch` | Fetch a city from Overpass API (cached in MongoDB) |
| GET | `/api/osm/cities` | List supported cities with cache status |

**POST /api/osm/fetch — Body:**
```json
{ "cityName": "Mumbai", "forceRefresh": false }
```

**Response:**
```json
{
  "cached": false,
  "graph": {
    "_id": "...",
    "cityName": "Mumbai",
    "source": "osm",
    "nodes": [ { "id": 0, "name": "KEM Hospital", "type": "hospital", "demand": 255, "lat": 18.99, "lon": 72.84 } ],
    "edges": [ { "from": 0, "to": 1, "distance": 1.23 } ]
  }
}
```

### Optimization

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/optimize` | Run the C++ greedy optimizer |
| GET | `/api/optimize/history/:graphId` | Get past runs for a graph |

**POST /api/optimize — Body:**
```json
{
  "graphId": "...",
  "k": 3,
  "capacity": 300,
  "weights": {
    "overloadPenaltyWeight": 10,
    "waitingPenaltyWeight": 5,
    "clusteringPenaltyWeight": 50
  }
}
```

**Response:**
```json
{
  "stations": [
    {
      "nodeId": 4, "name": "Saket Mall", "type": "mall",
      "lat": 28.52, "lon": 77.20,
      "costScore": 64036,
      "demandCovered": 1450,
      "stationLoad": 1450,
      "capacityUsedPct": 483.3,
      "avgDistToNode": 2.4
    }
  ],
  "coveragePercent": 87.5,
  "avgDistance": 2.3,
  "totalDemandServed": 2725,
  "totalCost": 76590
}
```

---

## Algorithm Explanation

### 1. Graph Representation

The city is stored as an **adjacency list** where each node holds its neighbors and edge weights (distances in km). This gives O(V + E) space complexity, efficient for sparse city graphs.

For OSM-fetched cities, road intersections and named POIs (hospitals, malls, metro stations, colleges, parks, offices) are extracted within a 5 km radius of the city center, spatially deduplicated within 80 m, and connected by edges derived from road ways.

### 2. Dijkstra's Algorithm

We use the **priority queue (min-heap)** variant of Dijkstra's algorithm to compute single-source shortest paths.

**Time Complexity:** O((V + E) log V) per source  
**Space Complexity:** O(V)

We run Dijkstra from every node — giving a **complete distance matrix** in O(V × (V+E) log V). This is acceptable for demonstration-scale graphs (50–300 nodes).

### 3. Utility Function (Three Components)

For a candidate station at node `s`, given that it would be assigned demand nodes `A(s)` (those closer to `s` than any already-placed station):

```
BaseUtility        = Σ [ servedDemand[i] ]   for i ∈ A(s) (Capped by station capacity)
TravelPenalty      = w₁ × AverageDistance(s, A(s))
ClusteringPenalty  = w₃ × exp(-min_dist_to_nearest_existing_station)

TotalUtility(s)    = BaseUtility - TravelPenalty - ClusteringPenalty
```

The algorithm maximizes this utility score. The clustering penalty is **soft** — high-demand dense areas can still receive nearby stations if the demand justifies the penalty.

### 4. Improved Iterative Greedy Optimizer

The original greedy approach had a critical flaw: each station was evaluated as if it were the *only* station serving the entire city, causing later selections to cluster near the first and overloading stations. The improved Utility Maximization algorithm:

```
Algorithm: IterativeGreedyPlacement(Graph G, int k, double capacity, vector<int> candidates)

1.  Compute distMatrix[i][j] via Dijkstra from every candidate node — O(C × V log V)
2.  placed = {}
3.  Repeat k times:
    a. For each candidate c ∉ placed:
         - assignedNodes(c) = { i : dist(c,i) < dist(nearest(i), i) }
         - Assign demand greedily up to station capacity limit
         - Compute TotalUtility(c)
    b. bestNode = candidate with maximum TotalUtility
    c. Add bestNode to placed
    d. Deduct served demand from city graph
    e. Update nearest-station assignments for all nodes
4.  Compute final analytics (coverage, avg distance)
5.  Return placed
```

**Why this is better:**
- Round 2 onward only targets demand *not already covered* by previous stations
- `demandCovered` per station reflects actual nearest-station assignment (realistic load)
- Stations spread across the city naturally due to both demand depletion and clustering penalty

**Time Complexity:** O(V² log V + k × V²)

### 5. Demand Generation

EV demand is assigned automatically based on OpenStreetMap amenity tags:

| OSM Tag | Node Type | Base Demand (EV/day) |
|---|---|---|
| `shop=mall` | mall | 500 ± 10% |
| `railway=station` | metro | 400 ± 10% |
| `amenity=university` | college | 300 ± 10% |
| `amenity=hospital` | hospital | 250 ± 10% |
| `office=*` | office | 280 ± 10% |
| `amenity=fuel` / junction | intersection | 80 ± 10% |
| `leisure=park` | park | 100 ± 10% |
| `landuse=residential` | residential | 150 ± 10% |
| `shop=supermarket` | market | 200 ± 10% |

Users can override any node's demand manually via the City Graph page.

---

## UML Diagrams

### System Architecture Diagram

```mermaid
graph TB
    subgraph Frontend["Frontend (React + Leaflet)"]
        UI[Dashboard / CityLoader / GraphManager / Optimizer / History]
    end
    subgraph Backend["Backend (Node.js + Express)"]
        API[REST API]
        OSM[OSM Fetcher + Parser]
        CP[child_process launcher]
    end
    subgraph DB["Database (MongoDB)"]
        G[(graphs)]
        OR[(optimizationRuns)]
    end
    subgraph Engine["C++ Optimization Engine"]
        GRAPH[graph.cpp]
        DIJ[dijkstra.cpp]
        COST[cost_function.cpp]
        GREEDY[greedy_optimizer.cpp]
        MAIN[main.cpp]
    end
    subgraph External["External APIs"]
        OA[Overpass API]
        NOM[Nominatim Geocoder]
    end

    UI -->|HTTP JSON| API
    API --> G
    API --> OR
    API --> CP
    API --> OSM
    OSM -->|HTTP| OA
    OSM -->|HTTP| NOM
    OSM --> G
    CP -->|stdin JSON| MAIN
    MAIN --> GRAPH
    GRAPH --> DIJ
    DIJ --> COST
    COST --> GREEDY
    GREEDY -->|stdout JSON| CP
    CP --> API
    API --> UI
```

### Use Case Diagram

```mermaid
graph LR
    Planner((Urban Planner))
    Engineer((Transport Engineer))

    Planner --> UC0[Fetch City from OpenStreetMap]
    Planner --> UC1[Load Saved City Dataset]
    Planner --> UC2[Override Node Demand]
    Planner --> UC3[Select Manual Candidate Sites]
    Planner --> UC4[Configure k, Capacity, Weights]
    Planner --> UC5[Run Optimizer]
    Planner --> UC6[View Results on Map]
    Engineer --> UC5
    Engineer --> UC6
    Engineer --> UC7[Compare Past Runs]
    Engineer --> UC8[Analyze Station Utilization]

    UC4 --> UC8[C++ Iterative Greedy]
    UC8 --> UC9[Dijkstra All-Pairs SSSP]
    UC8 --> UC10[Cost Function + Clustering Penalty]
```

### Activity Diagram — Optimization Flow

```mermaid
flowchart TD
    A([Start]) --> B[User selects city graph]
    B --> C[User sets k, capacity, w1, w2, w3]
    C --> D[POST /api/optimize]
    D --> E[Backend fetches graph from MongoDB]
    E --> F[Serialize graph to JSON with clusteringPenaltyWeight]
    F --> G[Spawn C++ optimizer via child_process]
    G --> H[C++ parses input JSON]
    H --> I[Build adjacency list graph]
    I --> J[Run Dijkstra from every node — O V² log V]
    J --> K{k stations placed?}
    K -- No --> L[Compute nearest-station assignments for all nodes]
    L --> M[Evaluate cost for each candidate using only unassigned demand]
    M --> N[Add clustering penalty for proximity to placed stations]
    N --> O[Select minimum cost candidate]
    O --> P[Place station — update coverage assignments]
    P --> K
    K -- Yes --> Q[Compute analytics: coverage%, avgDistance, stationLoad, capacityUsed%]
    Q --> R[Output result JSON to stdout]
    R --> S[Node.js parses result]
    S --> T[Save OptimizationRun to MongoDB]
    T --> U[Return JSON to frontend]
    U --> V[Render stations on Leaflet map + utilization bars]
    V --> ([End])
```

### Sequence Diagram

```mermaid
sequenceDiagram
    actor User
    participant React as React Frontend
    participant Express as Express Backend
    participant Overpass as Overpass API
    participant MongoDB
    participant CPP as C++ Engine

    User->>React: Enter city name "Mumbai"
    React->>Express: POST /api/osm/fetch {cityName: "Mumbai"}
    Express->>Overpass: Overpass QL query (5km radius)
    Overpass-->>Express: OSM elements (nodes, ways)
    Express->>Express: Parse OSM → graph schema (dedup, edges, demand)
    Express->>MongoDB: Save Graph {source: "osm", nodes, edges}
    Express-->>React: {graph}

    User->>React: Click "Run Optimizer" (k=3, cap=300, w3=50)
    React->>Express: POST /api/optimize {graphId, k, capacity, weights}
    Express->>MongoDB: findById(graphId)
    MongoDB-->>Express: Graph {nodes, edges}
    Express->>CPP: spawn optimizer.exe, pipe JSON via stdin
    CPP->>CPP: loadFromJSON + buildAdjacencyList
    CPP->>CPP: allPairsShortestPaths (Dijkstra × V)
    CPP->>CPP: runGreedyOptimizer — k rounds with demand deduction
    CPP-->>Express: stdout JSON {stations[stationLoad, capacityUsedPct], coverage, avgDistance}
    Express->>MongoDB: save OptimizationRun
    Express-->>React: HTTP 200 {stations, analytics}
    React->>User: Render map + utilization bars + analytics cards
```

### Class Diagram (C++ Engine)

```mermaid
classDiagram
    class Edge {
        +int to
        +double distance
    }

    class Node {
        +int id
        +string name
        +string type
        +double demand
        +double lat
        +double lon
        +vector~Edge~ neighbors
    }

    class Graph {
        +vector~Node~ nodes
        +int nodeCount
        +addNode()
        +addEdge()
        +loadFromJSON()
    }

    class CostWeights {
        +double overloadPenaltyWeight
        +double waitingPenaltyWeight
        +double clusteringPenaltyWeight
    }

    class StationCost {
        +double travelCost
        +double overloadPenalty
        +double waitingPenalty
        +double clusteringPenalty
        +double total
    }

    class PlacedStation {
        +int nodeId
        +string nodeName
        +string nodeType
        +double lat
        +double lon
        +double costScore
        +double demandCovered
        +double stationLoad
        +double capacityUsedPct
        +double avgDistToNode
    }

    class OptimizationResult {
        +vector~PlacedStation~ stations
        +double coveragePercent
        +double avgDistance
        +double totalDemandServed
        +double totalCost
    }

    Graph "1" --> "many" Node
    Node "1" --> "many" Edge
    OptimizationResult "1" --> "k" PlacedStation
```

### Data Flow Diagram

```mermaid
flowchart LR
    subgraph Input
        OSM[OpenStreetMap\\nOverpass API]
        SEED[Sample Data\\nDelhi Region]
        UD[User Demand\\nOverrides]
        CFG[Config\\nk, capacity, w1 w2 w3]
    end

    subgraph Processing
        DB[(MongoDB)]
        CPP[C++ Engine\\nDijkstra + Iterative Greedy\\n+ Clustering Penalty]
    end

    subgraph Output
        MAP[Map Visualization\\nLeaflet]
        STATS[Analytics\\ncoverage, avgDist\\nstationLoad, capacityUsed%]
        HIST[History\\nrun comparisons]
    end

    OSM --> DB
    SEED --> DB
    UD --> DB
    DB --> CPP
    CFG --> CPP
    CPP --> DB
    DB --> MAP
    DB --> STATS
    DB --> HIST
```

---

## Contributors

Designed, developed, and documented entirely as a solo project — covering the full stack from C++ algorithm design to React frontend, OpenStreetMap integration, and multi-city infrastructure planning.

---

## Project Context

This project was built as a **Design and Analysis of Algorithms (DAA)** course project. The primary focus is on demonstrating:

- Graph representation and adjacency list traversal
- Dijkstra's single-source shortest path algorithm (min-heap variant)
- Greedy algorithm design, analysis, and iterative improvement
- Facility Location Problem approximation
- Time and space complexity analysis
- Real-world problem modeling using algorithmic techniques
- OpenStreetMap data integration and spatial graph construction
