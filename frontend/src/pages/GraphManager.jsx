import { useState, useEffect } from 'react';
import { graphsAPI } from '../utils/api';
import { formatCategory } from '../utils/labels';
import CityMap from '../components/CityMap';

function GraphManager({ selectedGraph, onGraphSelect }) {
  const [graphs, setGraphs]         = useState([]);
  const [editNode, setEditNode]     = useState(null);
  const [newDemand, setNewDemand]   = useState('');
  const [saving, setSaving]         = useState(false);
  const [message, setMessage]       = useState(null);

  useEffect(() => {
    loadGraphs();
  }, []);

  async function loadGraphs() {
    try {
      const res = await graphsAPI.list();
      setGraphs(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  function handleNodeClick(node) {
    setEditNode(node);
    setNewDemand(String(node.demand));
  }

  async function saveNewDemand() {
    if (!editNode || !selectedGraph) return;
    const d = parseInt(newDemand);
    if (isNaN(d) || d < 0) {
      setMessage({ type: 'error', text: 'Demand must be a positive number' });
      return;
    }
    try {
      setSaving(true);
      await graphsAPI.updateDemand(selectedGraph._id, editNode.id, d);
      // Refresh the graph
      const res = await graphsAPI.get(selectedGraph._id);
      onGraphSelect(res.data);
      setEditNode(null);
      setMessage({ type: 'success', text: `Demand for "${editNode.name}" updated to ${d} EV/day` });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to save: ' + err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">City Graph Manager</div>
        {graphs.length > 1 && (
          <div style={{ display: 'flex', gap: 8 }}>
            {graphs.map(g => (
              <button
                key={g._id}
                className={`btn btn-sm ${selectedGraph?._id === g._id ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => onGraphSelect(g)}
              >
                {g.cityName}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="page-content">
        {message && (
          <div className={`alert alert-${message.type === 'error' ? 'error' : 'success'}`}>
            {message.text}
          </div>
        )}

        {!selectedGraph ? (
          <div className="alert alert-info">
            No graph selected. Load sample data from the Dashboard first.
          </div>
        ) : (
          <div className="two-col" style={{ alignItems: 'start', height: 'calc(100vh - 130px)' }}>
            {/* Map — click a node to edit demand */}
            <div style={{ height: '100%' }}>
              <div className="alert alert-info" style={{ marginBottom: 12 }}>
                Click any node on the map to manually override its EV demand.
              </div>
              <CityMap
                graph={selectedGraph}
                onNodeClick={handleNodeClick}
              />
            </div>

            {/* Right panel: node editor + list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* Demand editor */}
              {editNode ? (
                <div className="card" style={{ borderLeft: '3px solid var(--color-blue)' }}>
                  <div className="card-title">Edit Demand — {editNode.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10 }}>
                    Category: <span className={`badge badge-${editNode.type}`}>{formatCategory(editNode.type)}</span>
                    &nbsp;&nbsp;Node ID: <span className="mono">{editNode.id}</span>
                  </div>
                  <div className="form-group">
                    <label className="form-label">EV Demand (vehicles/day)</label>
                    <input
                      className="form-input"
                      type="number"
                      value={newDemand}
                      onChange={e => setNewDemand(e.target.value)}
                      min="0"
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-success" onClick={saveNewDemand} disabled={saving}>
                      {saving ? <span className="spinner" /> : null} Save
                    </button>
                    <button className="btn btn-outline" onClick={() => setEditNode(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="card" style={{ borderLeft: '3px solid var(--border-strong)' }}>
                  <div className="card-title">Manual Demand Override</div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                    Click a node on the map to override its demand value.
                    <div className="alert alert-info" style={{ marginTop: 20 }}>
                      Auto-generated values are based on location category:<br />
                      Commercial Hub (500) → Educational Zone (300) → Healthcare (250) → Residential Area (150) → Landmark / Transit Point (80)
                    </div>
                  </div>
                </div>
              )}

              {/* Node list */}
              <div className="card">
                <div className="card-title">All Nodes ({selectedGraph.nodes.length})</div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Location Name</th>
                      <th>Category</th>
                      <th>Demand (EV/day)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedGraph.nodes.slice().sort((a, b) => b.demand - a.demand).map(node => (
                      <tr
                        key={node.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleNodeClick(node)}
                      >
                        <td style={{ fontWeight: 500 }}>{node.name}</td>
                        <td><span className={`badge badge-${node.type}`}>{formatCategory(node.type)}</span></td>
                        <td className="mono">{node.demand}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default GraphManager;
