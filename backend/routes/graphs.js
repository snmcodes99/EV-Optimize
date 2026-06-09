const express = require('express');
const router = express.Router();
const { Graph } = require('../models');
const { generateDemand } = require('../utils/demandGenerator');
const seedData = require('../utils/seedData');

// GET /api/graphs — list all saved city graphs
router.get('/', async (req, res) => {
  try {
    const graphs = await Graph.find({}, 'cityName createdAt nodes edges');
    res.json(graphs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/graphs/:id — get one graph by ID
router.get('/:id', async (req, res) => {
  try {
    const graph = await Graph.findById(req.params.id);
    if (!graph) return res.status(404).json({ error: 'Graph not found' });
    res.json(graph);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/graphs — create a new graph
router.post('/', async (req, res) => {
  try {
    const { cityName, nodes, edges } = req.body;
    // Auto-generate demand if not provided
    const processedNodes = nodes.map(n => ({
      ...n,
      demand: n.demand ?? generateDemand(n.type)
    }));
    const graph = new Graph({ cityName, nodes: processedNodes, edges });
    await graph.save();
    res.status(201).json(graph);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /api/graphs/:id/demand — update demand for specific nodes
router.patch('/:id/demand', async (req, res) => {
  try {
    const { nodeId, demand } = req.body;
    const graph = await Graph.findById(req.params.id);
    if (!graph) return res.status(404).json({ error: 'Graph not found' });

    const node = graph.nodes.find(n => n.id === nodeId);
    if (!node) return res.status(404).json({ error: 'Node not found' });

    node.demand = demand;
    graph.markModified('nodes');
    await graph.save();
    res.json({ message: 'Demand updated', node });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/graphs/seed — load the built-in sample city graph
router.post('/seed', async (req, res) => {
  try {
    const existing = await Graph.findOne({ cityName: seedData.cityName });
    if (existing) return res.json(existing);

    const graph = new Graph({ ...seedData, source: 'seed' });
    await graph.save();
    res.status(201).json(graph);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
