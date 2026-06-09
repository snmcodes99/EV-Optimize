const mongoose = require('mongoose');

// --- Graph Model ---
const edgeSchema = new mongoose.Schema({
  from: Number,
  to: Number,
  distance: Number
}, { _id: false });

const nodeSchema = new mongoose.Schema({
  id: Number,
  name: String,
  type: String,  // mall, college, hospital, residential, intersection
  demand: Number,
  lat: Number,
  lon: Number
}, { _id: false });

const graphSchema = new mongoose.Schema({
  cityName: { type: String, required: true },
  nodes: [nodeSchema],
  edges: [edgeSchema],
  // How this graph was created: 'seed' | 'osm' | 'manual'
  source: { type: String, enum: ['seed', 'osm', 'manual'], default: 'manual' },
  createdAt: { type: Date, default: Date.now }
});

const Graph = mongoose.model('Graph', graphSchema);

// --- Optimization Run Model ---
// Stores both the input params and the result together for simplicity
const stationResultSchema = new mongoose.Schema({
  nodeId: Number,
  name: String,
  type: String,
  lat: Number,
  lon: Number,
  costScore: Number,
  demandCovered: Number,
  stationLoad: Number,
  capacityUsedPct: Number,
  avgDistToNode: Number
}, { _id: false });

const optimizationRunSchema = new mongoose.Schema({
  graphId: { type: mongoose.Schema.Types.ObjectId, ref: 'Graph' },
  k: Number,
  capacity: Number,
  weights: {
    overloadPenaltyWeight: { type: Number, default: 10 },
    waitingPenaltyWeight:  { type: Number, default: 5 }
  },
  candidateNodes: [Number], // array of node IDs

  // Results
  stations: [stationResultSchema],
  coveragePercent: Number,
  avgDistance: Number,
  totalDemandServed: Number,
  totalCost: Number,
  createdAt: { type: Date, default: Date.now }
});

const OptimizationRun = mongoose.model('OptimizationRun', optimizationRunSchema);

module.exports = { Graph, OptimizationRun };
