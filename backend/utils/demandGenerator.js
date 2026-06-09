// Auto-generates EV demand based on location type.
// These values are rough estimates meant to reflect real-world usage patterns.
// Users can override them manually through the UI.

const demandByType = {
  mall:         500,   // high foot traffic, long parking times
  college:      300,   // students + staff, predictable peak hours
  hospital:     250,   // staff shifts, visitor traffic
  office:       280,   // 9-to-5 workers, lunch charging
  residential:  150,   // overnight home charging demand spills to nearby public spots
  intersection: 80,    // pass-through, low dwell time
  park:         100,   // leisure, medium dwell
  metro:        400,   // commuters, high turnover
  market:       200,   // short visits, moderate demand
};

function generateDemand(type) {
  const base = demandByType[type] ?? 100;
  // Add ±10% random variation to make it more realistic
  const variation = base * 0.1;
  return Math.round(base + (Math.random() * variation * 2) - variation);
}

module.exports = { generateDemand, demandByType };
