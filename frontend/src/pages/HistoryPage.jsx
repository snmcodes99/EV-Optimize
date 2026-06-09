import { useState, useEffect } from 'react';
import { optimizeAPI } from '../utils/api';
import { formatCategory } from '../utils/labels';

function HistoryPage({ selectedGraph }) {
  const [runs, setRuns]         = useState([]);
  const [loading, setLoading]   = useState(false);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    if (selectedGraph) loadHistory();
  }, [selectedGraph]);

  async function loadHistory() {
    try {
      setLoading(true);
      const res = await optimizeAPI.history(selectedGraph._id);
      setRuns(res.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }

  if (!selectedGraph) {
    return (
      <>
        <div className="topbar"><div className="topbar-title">Optimization History</div></div>
        <div className="page-content">
          <div className="alert alert-info">Select a city graph to view its optimization history.</div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Optimization History — {selectedGraph.cityName}</div>
        <button className="btn btn-outline btn-sm" onClick={loadHistory}>↻ Refresh</button>
      </div>

      <div className="page-content">
        {loading && <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}><span className="spinner" /></div>}

        {!loading && runs.length === 0 && (
          <div className="alert alert-info">No optimization runs yet for this graph. Go to <strong>Run Optimizer</strong> to create one.</div>
        )}

        {runs.map((run, i) => {
          const avgLoad = run.stations?.length > 0
            ? Math.round(run.stations.reduce((s, st) => s + (st.stationLoad ?? st.demandCovered ?? 0), 0) / run.stations.length)
            : 0;
          const avgCap = run.stations?.length > 0
            ? (run.stations.reduce((s, st) => s + (st.capacityUsedPct ?? 0), 0) / run.stations.length).toFixed(1)
            : 0;

          return (
            <div className="card" key={run._id} style={{ marginBottom: 16 }}>
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                onClick={() => setExpanded(expanded === i ? null : i)}
              >
                <div>
                  <span style={{ fontWeight: 600, fontSize: 15 }}>
                    Run #{runs.length - i} — k={run.k} stations, capacity={run.capacity} EV/day
                  </span>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                    {new Date(run.createdAt).toLocaleString()}
                    {run.weights?.clusteringPenaltyWeight
                      ? ` · cluster penalty w₃=${run.weights.clusteringPenaltyWeight}`
                      : ''}
                    {run.candidateNodes && run.candidateNodes.length > 0 && (
                      <span style={{ marginLeft: 8, padding: '2px 6px', background: '#dbeafe', color: '#1d4ed8', borderRadius: 4, fontWeight: 600 }}>
                        Manual Mode: {run.candidateNodes.length} Candidates
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
                  <div style={{ textAlign: 'center' }}>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>{run.coveragePercent?.toFixed(1)}%</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>coverage</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>{run.avgDistance?.toFixed(2)}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>avg km</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>{avgCap}%</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>avg capacity</div>
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: 18 }}>{expanded === i ? '▲' : '▼'}</div>
                </div>
              </div>

              {expanded === i && (
                <div style={{ marginTop: 16, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
                  {/* Summary stats */}
                  <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 16 }}>
                    <div className="stat-card">
                      <div className="stat-label">Coverage</div>
                      <div className="stat-value mono">{run.coveragePercent?.toFixed(1)}%</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-label">Avg Distance</div>
                      <div className="stat-value mono">{run.avgDistance?.toFixed(2)} km</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-label">Demand Served</div>
                      <div className="stat-value mono">{Math.round(run.totalDemandServed).toLocaleString()}</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-label">Total Cost</div>
                      <div className="stat-value mono">{Math.round(run.totalCost).toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 16 }}>
                    <div className="stat-card">
                      <div className="stat-label">Avg Station Load</div>
                      <div className="stat-value mono">{avgLoad.toLocaleString()} EV/day</div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-label">Avg Capacity Used</div>
                      <div className="stat-value mono">{avgCap}%</div>
                    </div>
                  </div>

                  {/* Per-station table */}
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Station Name</th>
                        <th>Category</th>
                        <th>Load (EV/day)</th>
                        <th>Capacity Used</th>
                        <th>Avg Distance</th>
                        <th>Cost Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {run.stations.map((s, j) => {
                        const cap = s.capacityUsedPct ?? 0;
                        const capColor = cap > 100 ? '#c62828' : cap > 80 ? '#f57c00' : '#2e7d32';
                        return (
                          <tr key={j}>
                            <td className="mono" style={{ color: 'var(--text-muted)' }}>{j + 1}</td>
                            <td style={{ fontWeight: 500 }}>⚡ {s.name}</td>
                            <td>
                              {s.type
                                ? <span className={`badge badge-${s.type}`}>{formatCategory(s.type)}</span>
                                : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                            </td>
                            <td className="mono">{Math.round(s.stationLoad ?? s.demandCovered ?? 0).toLocaleString()}</td>
                            <td className="mono" style={{ color: capColor, fontWeight: 600 }}>
                              {cap.toFixed(1)}%
                            </td>
                            <td className="mono">{s.avgDistToNode?.toFixed(2)} km</td>
                            <td className="mono">{Math.round(s.costScore).toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export default HistoryPage;
