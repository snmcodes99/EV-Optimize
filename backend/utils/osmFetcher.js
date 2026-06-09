/**
 * osmFetcher.js
 * Fetches road network + POI data from the OpenStreetMap Overpass API
 * for a given city. We use a two-query strategy:
 *   1. Road intersections (ways tagged highway=*) within a bounding box
 *   2. Point-of-interest amenities (hospitals, colleges, malls, etc.)
 *
 * To keep the graph manageable for the C++ optimizer, we limit the fetch
 * to a configurable radius around the city center (~5km), yielding
 * approximately 50-300 representative nodes — appropriate for a
 * university project demonstration.
 */

const axios = require('axios');

// Overpass API endpoint
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

// Known city centers (lat, lon) and fetch radius in km
// These cover the most commonly used Indian cities for this demo
const CITY_CONFIG = {
  'delhi':     { lat: 28.6139, lon: 77.2090, name: 'Delhi',     radiusKm: 6 },
  'mumbai':    { lat: 19.0760, lon: 72.8777, name: 'Mumbai',    radiusKm: 5 },
  'bangalore': { lat: 12.9716, lon: 77.5946, name: 'Bangalore', radiusKm: 5 },
  'bengaluru': { lat: 12.9716, lon: 77.5946, name: 'Bangalore', radiusKm: 5 },
  'hyderabad': { lat: 17.3850, lon: 78.4867, name: 'Hyderabad', radiusKm: 5 },
  'pune':      { lat: 18.5204, lon: 73.8567, name: 'Pune',      radiusKm: 5 },
  'chennai':   { lat: 13.0827, lon: 80.2707, name: 'Chennai',   radiusKm: 5 },
  'kolkata':   { lat: 22.5726, lon: 88.3639, name: 'Kolkata',   radiusKm: 5 },
  'ahmedabad': { lat: 23.0225, lon: 72.5714, name: 'Ahmedabad', radiusKm: 5 },
  'jaipur':    { lat: 26.9124, lon: 75.7873, name: 'Jaipur',    radiusKm: 5 },
};

/**
 * Resolve city config by name.
 * First checks our known list, then falls back to Nominatim geocoding.
 */
async function resolveCityConfig(cityName) {
  const key = cityName.toLowerCase().trim();

  if (CITY_CONFIG[key]) {
    return CITY_CONFIG[key];
  }

  // Fallback: use Nominatim to geocode unknown city names
  try {
    const geoRes = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: { q: cityName, format: 'json', limit: 1 },
      headers: {
        'User-Agent': 'EV-Station-Optimizer/1.0',
        'Accept': 'application/json'
      },
      timeout: 10000
    });

    if (geoRes.data && geoRes.data.length > 0) {
      const place = geoRes.data[0];
      return {
        lat: parseFloat(place.lat),
        lon: parseFloat(place.lon),
        name: place.display_name.split(',')[0],
        radiusKm: 5
      };
    }
  } catch (err) {
    // Nominatim failed — throw descriptive error
  }

  throw new Error(
    `City "${cityName}" not found. Supported cities: ${Object.values(CITY_CONFIG).map(c => c.name).join(', ')}`
  );
}

/**
 * Build Overpass QL query.
 * Fetches:
 *   - Road intersection nodes (ways with highway tags)
 *   - Named POI nodes (amenity, shop, leisure, landuse tags)
 * within a circular radius around the city center.
 */
function buildOverpassQuery(lat, lon, radiusM) {
  return `
[out:json][timeout:60];
(
  node["amenity"~"hospital|clinic|school|university|college|bank|fuel|parking"](around:${radiusM},${lat},${lon});
  node["shop"~"mall|supermarket|department_store"](around:${radiusM},${lat},${lon});
  node["leisure"~"park|stadium|sports_centre"](around:${radiusM},${lat},${lon});
  node["public_transport"~"station|stop_position"](around:${radiusM},${lat},${lon});
  node["railway"~"station|subway_entrance"](around:${radiusM},${lat},${lon});
  node["office"~"government|company|it"](around:${radiusM},${lat},${lon});
  node["landuse"~"residential|commercial|industrial"](around:${radiusM},${lat},${lon});
  way["highway"~"primary|secondary|tertiary|residential|trunk"](around:${radiusM},${lat},${lon});
);
out body;
>;
out skel qt;
`.trim();
}

/**
 * Fetch OSM data for a city.
 * Returns raw Overpass JSON { elements: [...] }.
 */
async function fetchOSMData(cityName) {
  const config = await resolveCityConfig(cityName);
  const radiusM = config.radiusKm * 1000;

  const query = buildOverpassQuery(config.lat, config.lon, radiusM);

  const response = await axios.post(OVERPASS_URL, query, {
    headers: {
      'Content-Type': 'text/plain',
      'User-Agent': 'EV-Station-Optimizer/1.0',
      'Accept': 'application/json'
    },
    timeout: 90000 // OSM can be slow
  });

  return {
    elements: response.data.elements,
    cityConfig: config
  };
}

module.exports = { fetchOSMData, resolveCityConfig, CITY_CONFIG };
