import { useState, useEffect } from 'react';
import { graphsAPI, optimizeAPI } from '../utils/api';
import { formatCategory } from '../utils/labels';
import CityMap from '../components/CityMap';

// Utilization bar — visual capacity indicator per station
function UtilBar({ pct }) {
  const clamped = Math.min(pct, 200); // cap display at 200%
  const color = pct > 100 ? '#c62828' : pct > 80 ? '#f57c00' : '#2e7d32';
  return (
    <div style={{ marginTop: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)', marginBottom: 2 }}>
        <span>Capacity used</span>
        <span style={{ color, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{pct.toFixed(1)}%</span>
      </div>
      <div style={{ height: 6, background: 'var(--bg-primary)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width: `${Math.min(clamped / 2, 100)}%`,
          background: color,
          borderRadius: 3,
          transition: 'width 0.5s ease'
        }} />
      </div>
      {pct > 100 && (
        <div style={{ fontSize: 10, color: '#c62828', marginTop: 2 }}>
          ⚠ Overloaded — increase station capacity or add more stations
        </div>
      )}
    </div>
  );
}

function OptimizePage({ selectedGraph, onGraphSelect }) {
  const [graphs, setGraphs]         = useState([]);
  const [k, setK]                   = useState(3);
  const [capacity, setCapacity]     = useState(300);
  const [overloadW, setOverloadW]   = useState(10);
  const [waitingW, setWaitingW]     = useState(5);
  const [clusterW, setClusterW]     = useState(50);
  const [running, setRunning]       = useState(false);
  const [result, setResult]         = useState(null);
  const [error, setError]           = useState(null);

  // Manual Mode State
  const [mode, setMode]             = useState('auto'); // 'auto' | 'manual'
  const [candidateNodes, setCandidateNodes] = useState([]);

  useEffect(() => {
    graphsAPI.list().then(res => {
      setGraphs(res.data);
      if (!selectedGraph && res.data.length > 0) onGraphSelect(res.data[0]);
    }).catch(() => {});
  }, []);

  async function handleRun() {
    if (!selectedGraph) return;
    try {
      setRunning(true);
      setError(null);
      setResult(null);
      const res = await optimizeAPI.run({
        graphId: selectedGraph._id,
        k: parseInt(k),
        capacity: parseFloat(capacity),
        weights: {
          overloadPenaltyWeight:   parseFloat(overloadW),
          waitingPenaltyWeight:    parseFloat(waitingW),
          clusteringPenaltyWeight: parseFloat(clusterW)
        },
        candidateNodes: mode === 'manual' ? candidateNodes : []
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setRunning(false);
    }
  }

  const stationIds     = result ? result.stations.map(s => s.nodeId) : [];
  const stationDetails = result ? result.stations : null;

  // Summary stats derived from result
  const totalAssigned = result
    ? result.stations.reduce((s, st) => s + (st.stationLoad ?? st.demandCovered), 0)
    : 0;

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Optimization Engine</div>
        {graphs.length > 1 && (
          <div style={{ display: 'flex', gap: 8 }}>
            {graphs.map(g => (
              <button
                key={g._id}
                className={`btn btn-sm ${selectedGraph?._id === g._id ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => { onGraphSelect(g); setResult(null); setCandidateNodes([]); }}
              >
                {g.cityName}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="page-content">
        {error && (
          <div className="alert alert-error">
            {error}
            {error.includes('optimizer') && (
              <div style={{ marginTop: 6, fontSize: 12 }}>
                Make sure you ran <code>make</code> inside <code>cpp-engine/</code> directory.
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '290px 1fr', gap: 20 }}>

          {/* Left: settings panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            <div className="card">
              <div className="card-title">Optimizer Settings</div>

              <div className="form-group">
                <label className="form-label">Number of Stations (k)</label>
                <input
                  className="form-input"
                  type="number"
                  value={k}
                  min={1}
                  max={selectedGraph?.nodes?.length || 50}
                  onChange={e => setK(e.target.value)}
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  How many EV charging stations to place
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Station Capacity (EV/day)</label>
                <input
                  className="form-input"
                  type="number"
                  value={capacity}
                  min={50}
                  onChange={e => setCapacity(e.target.value)}
                />
              </div>

              {/* Planning Mode Toggle */}
              <div className="form-group">
                <label className="form-label">Planning Mode</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button 
                    className={`btn btn-sm ${mode === 'auto' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1 }}
                    onClick={() => setMode('auto')}
                  >
                    Auto
                  </button>
                  <button 
                    className={`btn btn-sm ${mode === 'manual' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1 }}
                    onClick={() => setMode('manual')}
                  >
                    Manual Sites
                  </button>
                </div>
                {mode === 'manual' && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    Click on the map to select up to 50 candidate locations.
                  </div>
                )}
              </div>

              {mode === 'manual' && (
                <div className="card" style={{ padding: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>Candidates: {candidateNodes.length}/50</div>
                    <button 
                      className="btn btn-sm btn-outline" 
                      onClick={() => setCandidateNodes([])}
                      disabled={candidateNodes.length === 0}
                    >
                      Clear All
                    </button>
                  </div>
                </div>
              )}

              <button
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
                onClick={handleRun}
                disabled={running || !selectedGraph || (mode === 'manual' && candidateNodes.length === 0)}
              >
                {running ? <><span className="spinner" /> Running C++ Engine…</> : '▶ Run Greedy Optimizer'}
              </button>
            </div>

            {/* Cost function weights */}
            <div className="card">
              <div className="card-title">Cost Function Weights</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.7 }}>
                Total Cost = TravelCost + <strong>w₁</strong>×Overload + <strong>w₂</strong>×Waiting + <strong>w₃</strong>×Cluster
              </div>

              <div className="form-group">
                <label className="form-label">w₁ — Overload Penalty</label>
                <input className="form-input" type="number" value={overloadW} onChange={e => setOverloadW(e.target.value)} />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>Penalizes stations exceeding capacity</div>
              </div>
              <div className="form-group">
                <label className="form-label">w₂ — Waiting Penalty</label>
                <input className="form-input" type="number" value={waitingW} onChange={e => setWaitingW(e.target.value)} />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>Penalizes high demand-to-capacity ratio</div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">w₃ — Clustering Penalty</label>
                <input className="form-input" type="number" value={clusterW} onChange={e => setClusterW(e.target.value)} />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                  Penalizes placing stations near each other (soft — high-demand areas can still cluster)
                </div>
              </div>
            </div>

            {/* Current graph info */}
            {selectedGraph && (
              <div className="card">
                <div className="card-title">Current Graph</div>
                <div style={{ fontSize: 13, lineHeight: 1.9 }}>
                  <div><strong>{selectedGraph.cityName}</strong></div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    {selectedGraph.nodes.length} nodes · {selectedGraph.edges.length} edges
                  </div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    Total demand: <span className="mono">
                      {selectedGraph.nodes.reduce((s, n) => s + n.demand, 0).toLocaleString()}
                    </span> EV/day
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: map + results */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Map */}
            <div style={{ height: result ? 340 : 500 }}>
              <CityMap
                graph={selectedGraph}
                stationIds={stationIds}
                stationDetails={stationDetails}
                mode={mode}
                candidateNodes={candidateNodes}
                onNodeClick={(nodeId) => {
                  if (mode !== 'manual') return;
                  setCandidateNodes(prev => {
                    if (prev.includes(nodeId)) {
                      return prev.filter(id => id !== nodeId);
                    } else {
                      if (prev.length >= 50) return prev;
                      return [...prev, nodeId];
                    }
                  });
                }}
              />
            </div>

            {/* Results */}
            {result && (
              <>
                {/* Analytics cards */}
                <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                  <div className="stat-card">
                    <div className="stat-label">Coverage</div>
                    <div className="stat-value mono">{result.coveragePercent.toFixed(1)}</div>
                    <div className="stat-unit">% within 5 km</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Avg Distance</div>
                    <div className="stat-value mono">{result.avgDistance.toFixed(2)}</div>
                    <div className="stat-unit">km to nearest station</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Demand Served</div>
                    <div className="stat-value mono">{Math.round(result.totalDemandServed).toLocaleString()}</div>
                    <div className="stat-unit">EV/day</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Total Cost Score</div>
                    <div className="stat-value mono">{Math.round(result.totalCost).toLocaleString()}</div>
                    <div className="stat-unit">optimizer score</div>
                  </div>
                </div>

                {/* Additional derived stats */}
                <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                  <div className="stat-card">
                    <div className="stat-label">Avg Station Load</div>
                    <div className="stat-value mono">
                      {result.stations.length > 0 ? Math.round(totalAssigned / result.stations.length).toLocaleString() : 0}
                    </div>
                    <div className="stat-unit">EV/day per station</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Avg Capacity Used</div>
                    <div className="stat-value mono">
                      {result.stations.length > 0
                        ? (result.stations.reduce((s, st) => s + (st.capacityUsedPct || 0), 0) / result.stations.length).toFixed(1)
                        : 0}
                    </div>
                    <div className="stat-unit">% per station</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Uncovered Demand</div>
                    <div className="stat-value mono">
                      {Math.max(0, selectedGraph.nodes.reduce((s,n)=>s+n.demand,0) - Math.round(result.totalDemandServed)).toLocaleString()}
                    </div>
                    <div className="stat-unit">EV/day beyond 5km</div>
                  </div>
                </div>

                {/* Coverage progress bar */}
                <div className="card">
                  <div className="card-title">Demand Coverage (within 5 km of a station)</div>
                  <div style={{ marginBottom: 6, fontSize: 13, fontWeight: 500 }}>
                    {result.coveragePercent.toFixed(1)}% of city demand covered
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${result.coveragePercent}%` }} />
                  </div>
                </div>

                {/* Station list */}
                <div className="card">
                  <div className="card-title">Selected Station Locations ({result.stations.length})</div>
                  {result.stations.map((s, i) => (
                    <div className="station-item" key={s.nodeId}>
                      <div className="station-rank">{i + 1}</div>
                      <div className="station-info" style={{ flex: 1 }}>
                        <h4>{s.name}</h4>
                        <div className="coords">{s.lat.toFixed(4)}, {s.lon.toFixed(4)}</div>
                        {s.type && (
                          <span className={`badge badge-${s.type}`} style={{ marginTop: 4 }}>{formatCategory(s.type)}</span>
                        )}
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                          Avg road distance to assigned nodes: <span className="mono">{s.avgDistToNode.toFixed(2)} km</span>
                        </div>
                        <UtilBar pct={s.capacityUsedPct || 0} />
                      </div>
                      <div className="station-meta">
                        <div className="demand">{Math.round(s.stationLoad ?? s.demandCovered).toLocaleString()}</div>
                        <div className="label">EV/day assigned</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>
                          cost: {Math.round(s.costScore).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default OptimizePage;
