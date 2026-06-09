import { useState, useEffect } from 'react';
import { graphsAPI } from '../utils/api';
import { formatCategory } from '../utils/labels';
import CityMap from '../components/CityMap';

const SOURCE_LABELS = { osm: 'OpenStreetMap', seed: 'Sample Data', manual: 'Manual' };
const SOURCE_COLORS = { osm: '#1565c0', seed: '#2e7d32', manual: '#424242' };

const TYPE_COLORS = {
  mall: '#1565c0', metro: '#00695c', hospital: '#c62828',
  college: '#6a1b9a', office: '#283593', market: '#424242',
  park: '#558b2f', residential: '#2e7d32', intersection: '#e65100'
};

function DemandBarChart({ nodes }) {
  const byType = {};
  for (const n of nodes) {
    if (!byType[n.type]) byType[n.type] = 0;
    byType[n.type] += n.demand;
  }
  const rows = Object.entries(byType).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...rows.map(r => r[1]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
      {rows.map(([type, demand]) => (
        <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 120, fontSize: 11.5, color: 'var(--text-secondary)', flexShrink: 0, textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
            {formatCategory(type)}
          </div>
          <div style={{ flex: 1, height: 18, background: 'var(--bg-primary)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${(demand / max) * 100}%`,
              background: TYPE_COLORS[type] || '#64748b',
              borderRadius: 4,
              transition: 'width 0.5s ease'
            }} />
          </div>
          <div style={{ width: 52, fontSize: 11.5, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', textAlign: 'right' }}>
            {demand.toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  );
}

function Dashboard({ selectedGraph, onGraphSelect, onNavigate }) {
  const [graphs, setGraphs]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  useEffect(() => {
    loadGraphs();
  }, []);

  async function loadGraphs() {
    try {
      setLoading(true);
      const res = await graphsAPI.list();
      setGraphs(res.data);
      if (!selectedGraph && res.data.length > 0) {
        onGraphSelect(res.data[0]);
      }
    } catch {
      setError('Could not connect to backend. Make sure it is running on port 3001.');
    } finally {
      setLoading(false);
    }
  }

  const totalDemand = selectedGraph
    ? selectedGraph.nodes.reduce((s, n) => s + n.demand, 0)
    : 0;

  const highDemandNodes = selectedGraph
    ? selectedGraph.nodes.filter(n => n.demand > 300).length
    : 0;

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">
          Dashboard
          {selectedGraph && (
            <span style={{ fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 10, fontSize: 13 }}>
              — {selectedGraph.cityName}
            </span>
          )}
          {selectedGraph?.source && (
            <span
              className="source-badge"
              style={{ background: SOURCE_COLORS[selectedGraph.source] || '#424242', marginLeft: 8 }}
            >
              {SOURCE_LABELS[selectedGraph.source] || selectedGraph.source}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-outline" onClick={() => onNavigate('cityloader')}>
            🌐 Load City
          </button>
          <button className="btn btn-primary" onClick={() => onNavigate('optimize')} disabled={!selectedGraph}>
            ▶ Run Optimizer
          </button>
        </div>
      </div>

      <div className="page-content">
        {error && <div className="alert alert-error">{error}</div>}

        {graphs.length === 0 && !loading && (
          <div className="alert alert-info">
            No city graphs found. Click <strong>"Load City"</strong> above to fetch a city from OpenStreetMap or load sample data.
          </div>
        )}

        {/* Graph selector if multiple graphs exist */}
        {graphs.length > 1 && (
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-title">Switch City</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {graphs.map(g => (
                <button
                  key={g._id}
                  className={`btn ${selectedGraph?._id === g._id ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => onGraphSelect(g)}
                >
                  {g.source === 'osm' ? '🌐 ' : g.source === 'seed' ? '📦 ' : '✏️ '}
                  {g.cityName}
                </button>
              ))}
            </div>
          </div>
        )}

        {selectedGraph && (
          <>
            {/* Stats */}
            <div className="stat-grid">
              <div className="stat-card">
                <div className="stat-label">Total Nodes</div>
                <div className="stat-value mono">{selectedGraph.nodes.length}</div>
                <div className="stat-change">locations in graph</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Total Roads</div>
                <div className="stat-value mono">{selectedGraph.edges.length}</div>
                <div className="stat-change">bidirectional edges</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Total EV Demand</div>
                <div className="stat-value mono">{totalDemand.toLocaleString()}</div>
                <div className="stat-unit">EV / day</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">High-Demand Nodes</div>
                <div className="stat-value mono">{highDemandNodes}</div>
                <div className="stat-change">demand &gt; 300 EV/day</div>
              </div>
            </div>

            {/* Map + demand breakdown */}
            <div className="two-col" style={{ alignItems: 'start' }}>
              <div style={{ height: 460 }}>
                <CityMap graph={selectedGraph} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Demand distribution chart */}
                <div className="card">
                  <div className="card-title">Demand Distribution by Category</div>
                  <DemandBarChart nodes={selectedGraph.nodes} />
                  <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-muted)' }}>
                    Total: {totalDemand.toLocaleString()} EV/day · Avg: {Math.round(totalDemand / selectedGraph.nodes.length)} EV/node
                  </div>
                </div>

                {/* Node table */}
                <div className="card">
                  <div className="card-title">Top Demand Nodes</div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Location Name</th>
                        <th>Category</th>
                        <th>Demand (EV/day)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedGraph.nodes.slice().sort((a, b) => b.demand - a.demand).slice(0, 10).map(node => (
                        <tr key={node.id}>
                          <td style={{ fontWeight: 500 }}>{node.name}</td>
                          <td>
                            <span className={`badge badge-${node.type}`}>{formatCategory(node.type)}</span>
                          </td>
                          <td className="mono">{node.demand}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {selectedGraph.nodes.length > 10 && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
                      Showing top 10 of {selectedGraph.nodes.length} nodes
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {loading && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <span className="spinner" />
          </div>
        )}
      </div>
    </>
  );
}

export default Dashboard;
