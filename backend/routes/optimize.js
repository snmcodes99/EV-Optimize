const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const { Graph, OptimizationRun } = require('../models');

const OPTIMIZER_PATH = path.join(__dirname, '../../cpp-engine/optimizer.exe');

// POST /api/optimize
// Body: { graphId, k, capacity, weights? }
router.post('/', async (req, res) => {
  try {
    const { graphId, k, capacity, weights, candidateNodes } = req.body;

    if (!graphId || !k || !capacity) {
      return res.status(400).json({ error: 'graphId, k, and capacity are required' });
    }

    // Fetch graph from MongoDB
    const graph = await Graph.findById(graphId);
    if (!graph) return res.status(404).json({ error: 'Graph not found' });

    // Build the JSON payload for the C++ engine
    const payload = {
      k: parseInt(k),
      capacity: parseFloat(capacity),
      weights: {
        overloadPenaltyWeight:   (weights?.overloadPenaltyWeight)  ?? 10,
        waitingPenaltyWeight:    (weights?.waitingPenaltyWeight)   ?? 5,
        clusteringPenaltyWeight: (weights?.clusteringPenaltyWeight) ?? 50
      },
      candidateNodes: Array.isArray(candidateNodes) ? candidateNodes : [],
      graph: {
        nodes: graph.nodes.map(n => ({
          id: n.id,
          name: n.name,
          type: n.type,
          demand: n.demand,
          lat: n.lat,
          lon: n.lon
        })),
        edges: graph.edges.map(e => ({
          from: e.from,
          to: e.to,
          distance: e.distance
        }))
      }
    };

    const payloadStr = JSON.stringify(payload);

    // Launch the C++ optimizer executable
    // We pipe JSON in via stdin and read the result from stdout
    const result = await runOptimizer(payloadStr);

    // Save the run to MongoDB for history
    const run = new OptimizationRun({
      graphId,
      k: parseInt(k),
      capacity: parseFloat(capacity),
      weights: payload.weights,
      candidateNodes: payload.candidateNodes,
      stations: result.stations.map(s => ({
        nodeId: s.nodeId,
        name: s.name,
        type: s.type || '',
        lat: s.lat,
        lon: s.lon,
        costScore: s.costScore,
        demandCovered: s.demandCovered,
        stationLoad: s.stationLoad ?? s.demandCovered,
        capacityUsedPct: s.capacityUsedPct ?? 0,
        avgDistToNode: s.avgDistToNode
      })),
      coveragePercent: result.coveragePercent,
      avgDistance: result.avgDistance,
      totalDemandServed: result.totalDemandServed,
      totalCost: result.totalCost
    });
    await run.save();

    res.json({
      runId: run._id,
      ...result
    });

  } catch (err) {
    console.error('Optimization error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/optimize/history/:graphId — get past runs for a graph
router.get('/history/:graphId', async (req, res) => {
  try {
    const runs = await OptimizationRun.find(
      { graphId: req.params.graphId },
      '-__v'
    ).sort({ createdAt: -1 }).limit(10);
    res.json(runs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Spawn the C++ process, pipe in the payload, collect output
function runOptimizer(payloadStr) {
  return new Promise((resolve, reject) => {
    const proc = spawn(OPTIMIZER_PATH);
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', chunk => { stdout += chunk; });
    proc.stderr.on('data', chunk => { stderr += chunk; });

    proc.on('close', code => {
      if (code !== 0) {
        reject(new Error(`Optimizer exited with code ${code}: ${stderr}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (e) {
        reject(new Error(`Failed to parse optimizer output: ${stdout}`));
      }
    });

    proc.on('error', err => {
      reject(new Error(`Failed to launch optimizer: ${err.message}. Make sure to run 'make' in cpp-engine/`));
    });

    // Send the payload to stdin
    proc.stdin.write(payloadStr);
    proc.stdin.end();
  });
}

module.exports = router;
