/**
 * OSM Routes — /api/osm
 *
 * POST /api/osm/fetch   — Fetch a city from OpenStreetMap, save to MongoDB
 * GET  /api/osm/cities  — List supported cities + cached status
 */

const express = require('express');
const router  = express.Router();
const { Graph } = require('../models');
const { fetchOSMData, CITY_CONFIG } = require('../utils/osmFetcher');
const { parseOSMData } = require('../utils/osmParser');

/**
 * POST /api/osm/fetch
 * Body: { cityName: "Mumbai" }
 *
 * Workflow:
 *  1. Check if graph for this city already exists in MongoDB (cache)
 *  2. If cached → return immediately
 *  3. If not → fetch from Overpass, parse, save, return
 */
router.post('/fetch', async (req, res) => {
  try {
    const { cityName, forceRefresh = false } = req.body;

    if (!cityName || typeof cityName !== 'string') {
      return res.status(400).json({ error: 'cityName is required' });
    }

    const normalizedName = cityName.trim();

    // Check cache (unless forceRefresh requested)
    if (!forceRefresh) {
      const existing = await Graph.findOne({
        cityName: { $regex: new RegExp(`^${normalizedName}$`, 'i') },
        source: 'osm'
      });
      if (existing) {
        return res.json({ cached: true, graph: existing });
      }
    }

    // Fetch from Overpass
    console.log(`[OSM] Fetching data for: ${normalizedName}`);
    const { elements, cityConfig } = await fetchOSMData(normalizedName);

    if (!elements || elements.length === 0) {
      return res.status(422).json({
        error: `No OSM data found for "${normalizedName}". Try a major city name.`
      });
    }

    // Parse into graph format
    const graphData = parseOSMData(elements, cityConfig);

    if (graphData.nodes.length < 3) {
      return res.status(422).json({
        error: `Insufficient data for "${normalizedName}" (only ${graphData.nodes.length} nodes found). Try a more specific city name.`
      });
    }

    // Delete old OSM cache for this city if refreshing
    if (forceRefresh) {
      await Graph.deleteMany({
        cityName: { $regex: new RegExp(`^${cityConfig.name}$`, 'i') },
        source: 'osm'
      });
    }

    // Save to MongoDB
    const graph = new Graph(graphData);
    await graph.save();

    console.log(`[OSM] Saved ${graphData.nodes.length} nodes, ${graphData.edges.length} edges for ${graphData.cityName}`);
    res.status(201).json({ cached: false, graph });

  } catch (err) {
    console.error('[OSM] Error:', err.message);

    // Give user-friendly error messages for common failure modes
    if (err.message.includes('timeout') || err.code === 'ECONNABORTED') {
      return res.status(504).json({
        error: 'OpenStreetMap request timed out. Please try again in a moment.'
      });
    }

    if (err.response) {
      console.error('[OSM] API Response Error:');
      console.error(`      URL: ${err.config?.url}`);
      console.error(`      Status: ${err.response.status}`);
      console.error(`      Body:`, err.response.data);

      if (err.response.status === 429) {
        return res.status(429).json({
          error: 'OpenStreetMap rate limit reached (too many requests). Please wait a few minutes before trying again.'
        });
      }
    }

    if (err.message.includes('not found') || err.message.includes('Supported cities')) {
      return res.status(404).json({ error: err.message });
    }

    res.status(500).json({ error: 'Failed to fetch OSM data: ' + err.message + (err.response ? ` (Status ${err.response.status})` : '') });
  }
});

/**
 * GET /api/osm/cities
 * Returns the list of supported/preconfigured cities with their cached status.
 */
router.get('/cities', async (req, res) => {
  try {
    // Get all unique OSM-sourced city names from MongoDB
    const cachedGraphs = await Graph.find({ source: 'osm' }, 'cityName createdAt nodes');

    const cachedNames = new Set(cachedGraphs.map(g => g.cityName.toLowerCase()));

    const cities = Object.values(CITY_CONFIG).map(config => ({
      name: config.name,
      cached: cachedNames.has(config.name.toLowerCase()),
      graph: cachedGraphs.find(g => g.cityName.toLowerCase() === config.name.toLowerCase()) || null
    }));

    // Remove duplicate city names (bengaluru = bangalore)
    const seen = new Set();
    const unique = cities.filter(c => {
      if (seen.has(c.name)) return false;
      seen.add(c.name);
      return true;
    });

    res.json(unique);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
