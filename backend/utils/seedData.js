// Sample city graph for demonstration — loosely based on a Delhi urban layout.
// This gives evaluators and users a preloaded dataset to work with immediately.

module.exports = {
  cityName: "Sample City (Delhi Region)",
  nodes: [
    { id: 0,  name: "Connaught Place",      type: "mall",         demand: 520, lat: 28.6315, lon: 77.2167 },
    { id: 1,  name: "India Gate",            type: "intersection", demand: 80,  lat: 28.6129, lon: 77.2295 },
    { id: 2,  name: "AIIMS Hospital",        type: "hospital",     demand: 260, lat: 28.5672, lon: 77.2100 },
    { id: 3,  name: "IIT Delhi",             type: "college",      demand: 310, lat: 28.5450, lon: 77.1926 },
    { id: 4,  name: "Saket Mall",            type: "mall",         demand: 480, lat: 28.5244, lon: 77.2090 },
    { id: 5,  name: "Lajpat Nagar Market",   type: "market",       demand: 220, lat: 28.5700, lon: 77.2435 },
    { id: 6,  name: "Nehru Place",           type: "office",       demand: 290, lat: 28.5491, lon: 77.2509 },
    { id: 7,  name: "Greater Kailash",       type: "residential",  demand: 160, lat: 28.5358, lon: 77.2433 },
    { id: 8,  name: "Vasant Kunj",           type: "residential",  demand: 140, lat: 28.5212, lon: 77.1580 },
    { id: 9,  name: "Rajiv Chowk Metro",     type: "metro",        demand: 410, lat: 28.6328, lon: 77.2197 },
    { id: 10, name: "Hauz Khas Village",     type: "park",         demand: 110, lat: 28.5494, lon: 77.2001 },
    { id: 11, name: "South Extension",       type: "market",       demand: 195, lat: 28.5718, lon: 77.2205 },
    { id: 12, name: "Dwarka Sector 12",      type: "residential",  demand: 170, lat: 28.5921, lon: 77.0460 },
    { id: 13, name: "Janakpuri West Metro",  type: "metro",        demand: 390, lat: 28.6290, lon: 77.0847 },
    { id: 14, name: "Rohini College",        type: "college",      demand: 280, lat: 28.7280, lon: 77.1300 }
  ],
  edges: [
    { from: 0,  to: 1,  distance: 2.1 },
    { from: 0,  to: 9,  distance: 0.3 },
    { from: 0,  to: 11, distance: 4.2 },
    { from: 1,  to: 2,  distance: 5.1 },
    { from: 1,  to: 5,  distance: 3.8 },
    { from: 2,  to: 3,  distance: 2.9 },
    { from: 2,  to: 10, distance: 2.0 },
    { from: 2,  to: 11, distance: 3.1 },
    { from: 3,  to: 4,  distance: 3.3 },
    { from: 3,  to: 8,  distance: 3.0 },
    { from: 4,  to: 7,  distance: 1.5 },
    { from: 4,  to: 8,  distance: 3.6 },
    { from: 5,  to: 6,  distance: 2.5 },
    { from: 5,  to: 11, distance: 2.0 },
    { from: 6,  to: 7,  distance: 1.8 },
    { from: 7,  to: 10, distance: 2.3 },
    { from: 9,  to: 13, distance: 8.5 },
    { from: 10, to: 3,  distance: 1.5 },
    { from: 11, to: 6,  distance: 2.8 },
    { from: 12, to: 13, distance: 9.1 },
    { from: 12, to: 8,  distance: 6.4 },
    { from: 13, to: 14, distance: 12.0 },
    { from: 14, to: 0,  distance: 14.5 }
  ]
};
