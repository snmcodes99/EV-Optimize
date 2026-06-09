/**
 * osmParser.js
 * Converts raw Overpass API output into the Graph schema format used by
 * MongoDB and the C++ optimizer.
 *
 * Strategy:
 *   1. Extract named POI nodes (hospitals, malls, colleges, etc.) → high-value nodes
 *   2. Extract road way nodes that are intersections (appear in multiple ways) → connectivity nodes
 *   3. Spatially deduplicate nodes within 80m of each other
 *   4. Build edges between adjacent nodes on the same road way
 *   5. Assign demand using demandGenerator based on OSM tags
 *   6. Limit total nodes to MAX_NODES to keep the C++ optimizer fast
 */

const { generateDemand } = require('./demandGenerator');

const MAX_NODES = 300;  // upper limit for C++ performance
const DEDUP_RADIUS_M = 80; // merge nodes within 80 meters

/**
 * Map OSM amenity/shop/leisure tags to our internal node types
 */
function osmTagToNodeType(element) {
  const tags = element.tags || {};

  const amenity = tags.amenity || '';
  const shop    = tags.shop    || '';
  const leisure = tags.leisure || '';
  const railway = tags.railway || '';
  const pubTrans = tags.public_transport || '';
  const office  = tags.office || '';
  const landuse = tags.landuse || '';

  if (shop === 'mall' || shop === 'department_store') return 'mall';
  if (shop === 'supermarket') return 'market';
  if (amenity === 'hospital' || amenity === 'clinic') return 'hospital';
  if (amenity === 'university' || amenity === 'college' || amenity === 'school') return 'college';
  if (railway === 'station' || railway === 'subway_entrance' ||
      pubTrans === 'station' || pubTrans === 'stop_position') return 'metro';
  if (amenity === 'fuel' || amenity === 'parking') return 'intersection';
  if (leisure === 'park' || leisure === 'stadium' || leisure === 'sports_centre') return 'park';
  if (office) return 'office';
  if (landuse === 'residential') return 'residential';
  if (landuse === 'commercial' || landuse === 'industrial') return 'office';

  return 'intersection';
}

/**
 * Get a human-readable name for an OSM element
 */
function osmElementName(element, type, index) {
  const tags = element.tags || {};
  if (tags.name) return tags.name;
  if (tags['name:en']) return tags['name:en'];

  // Generate a reasonable fallback name
  const typeLabels = {
    hospital: 'Hospital', college: 'Campus', mall: 'Mall',
    metro: 'Metro Station', park: 'Park', office: 'Office Area',
    residential: 'Residential Zone', market: 'Market', intersection: 'Junction'
  };
  return `${typeLabels[type] || 'Location'} ${index + 1}`;
}

/**
 * Haversine distance between two lat/lon points in meters
 */
function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Haversine distance in km
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  return haversineM(lat1, lon1, lat2, lon2) / 1000;
}

/**
 * Spatially deduplicate a list of candidate nodes.
 * If two nodes are within DEDUP_RADIUS_M meters, keep the one with
 * higher-priority type (malls > metros > hospitals > ... > intersections).
 */
const TYPE_PRIORITY = {
  mall: 9, metro: 8, hospital: 7, college: 6, office: 5,
  market: 4, park: 3, residential: 2, intersection: 1
};

function deduplicateNodes(candidates) {
  const kept = [];
  for (const c of candidates) {
    let merged = false;
    for (const k of kept) {
      if (haversineM(c.lat, c.lon, k.lat, k.lon) < DEDUP_RADIUS_M) {
        // Prefer higher-priority type
        if ((TYPE_PRIORITY[c.type] || 0) > (TYPE_PRIORITY[k.type] || 0)) {
          k.type = c.type;
          k.name = c.name;
        }
        merged = true;
        break;
      }
    }
    if (!merged) kept.push({ ...c });
  }
  return kept;
}

/**
 * Main parser: converts Overpass API elements into Graph schema.
 * Returns { cityName, nodes, edges }
 */
function parseOSMData(elements, cityConfig) {
  const nodeById = new Map(); // OSM node id → element
  const waysList = [];

  // Separate nodes and ways
  for (const el of elements) {
    if (el.type === 'node') {
      nodeById.set(el.id, el);
    } else if (el.type === 'way') {
      waysList.push(el);
    }
  }

  // --- Step 1: Collect POI nodes ---
  const poiCandidates = [];
  for (const [, el] of nodeById) {
    const tags = el.tags || {};
    const hasPOITag = tags.amenity || tags.shop || tags.leisure ||
                      tags.railway || tags.public_transport || tags.office || tags.landuse;
    if (!hasPOITag || !el.lat || !el.lon) continue;

    const type = osmTagToNodeType(el);
    poiCandidates.push({
      osmId: el.id,
      lat: el.lat,
      lon: el.lon,
      type,
      name: osmElementName(el, type, poiCandidates.length)
    });
  }

  // --- Step 2: Collect road intersection nodes ---
  // A node is an intersection if it appears in 2+ different ways
  const nodeAppearances = new Map();
  for (const way of waysList) {
    for (const nid of (way.nodes || [])) {
      nodeAppearances.set(nid, (nodeAppearances.get(nid) || 0) + 1);
    }
  }

  const intersectionCandidates = [];
  for (const [nid, count] of nodeAppearances) {
    if (count < 2) continue;
    const el = nodeById.get(nid);
    if (!el || !el.lat || !el.lon) continue;
    intersectionCandidates.push({
      osmId: nid,
      lat: el.lat,
      lon: el.lon,
      type: 'intersection',
      name: `Junction ${intersectionCandidates.length + 1}`
    });
  }

  // --- Step 3: Combine POIs + intersections, deduplicate ---
  // POIs first (higher priority in dedup), then intersections
  const allCandidates = [...poiCandidates, ...intersectionCandidates];
  let deduped = deduplicateNodes(allCandidates);

  // Ensure we have the city center node if graph would be too sparse
  if (deduped.length < 5) {
    deduped.push({
      osmId: -1,
      lat: cityConfig.lat,
      lon: cityConfig.lon,
      type: 'intersection',
      name: `${cityConfig.name} Center`
    });
  }

  // Limit to MAX_NODES (prioritize POIs over intersections)
  const pois = deduped.filter(n => n.type !== 'intersection');
  const junctions = deduped.filter(n => n.type === 'intersection');
  const maxJunctions = Math.max(0, MAX_NODES - pois.length);
  deduped = [...pois, ...junctions.slice(0, maxJunctions)];

  // --- Step 4: Assign internal IDs and demand ---
  const osmIdToInternal = new Map();
  const nodes = deduped.map((c, i) => {
    osmIdToInternal.set(c.osmId, i);
    return {
      id: i,
      name: c.name,
      type: c.type,
      demand: generateDemand(c.type),
      lat: c.lat,
      lon: c.lon
    };
  });

  // --- Step 5: Build edges from road ways ---
  // For each way, connect consecutive nodes that both survived dedup
  const edgeSet = new Set();
  const edges = [];

  for (const way of waysList) {
    const wayNodes = (way.nodes || [])
      .filter(nid => osmIdToInternal.has(nid))
      .map(nid => osmIdToInternal.get(nid));

    for (let i = 0; i < wayNodes.length - 1; i++) {
      const a = wayNodes[i];
      const b = wayNodes[i + 1];
      if (a === b) continue;

      const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
      if (edgeSet.has(key)) continue;
      edgeSet.add(key);

      const na = nodes[a];
      const nb = nodes[b];
      const dist = haversineKm(na.lat, na.lon, nb.lat, nb.lon);

      if (dist > 0.01 && dist < 20) { // ignore trivial/huge edges
        edges.push({ from: a, to: b, distance: parseFloat(dist.toFixed(3)) });
      }
    }
  }

  // --- Step 6: Fallback — connect nearby nodes if graph is sparse ---
  // If a node has no edges, connect it to its nearest neighbor
  const nodeHasEdge = new Set();
  for (const e of edges) {
    nodeHasEdge.add(e.from);
    nodeHasEdge.add(e.to);
  }

  for (let i = 0; i < nodes.length; i++) {
    if (nodeHasEdge.has(i)) continue;

    let minDist = Infinity, minJ = -1;
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const d = haversineKm(nodes[i].lat, nodes[i].lon, nodes[j].lat, nodes[j].lon);
      if (d < minDist) { minDist = d; minJ = j; }
    }

    if (minJ >= 0 && minDist < 20) {
      const key = `${Math.min(i, minJ)}-${Math.max(i, minJ)}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push({ from: i, to: minJ, distance: parseFloat(minDist.toFixed(3)) });
      }
    }
  }

  return {
    cityName: cityConfig.name,
    nodes,
    edges,
    source: 'osm'
  };
}

module.exports = { parseOSMData };
