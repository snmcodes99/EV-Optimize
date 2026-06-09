/**
 * CityLoader.jsx
 * Multi-city loading page supporting two modes:
 *   Mode 1: OpenStreetMap — enter any city name, fetch live road network
 *   Mode 2: Saved Datasets — pick from cached/seeded graphs in MongoDB
 */
import { useState, useEffect } from 'react';
import { graphsAPI, osmAPI } from '../utils/api';
import { formatCategory } from '../utils/labels';
import CityMap from '../components/CityMap';

// Supported city presets (matches backend CITY_CONFIG)
const PRESET_CITIES = [
  { name: 'Delhi',     flag: '🏛️', desc: 'National Capital Region' },
  { name: 'Mumbai',    flag: '🏙️', desc: 'Financial Capital' },
  { name: 'Bangalore', flag: '💻', desc: 'Silicon Valley of India' },
  { name: 'Hyderabad', flag: '🕌', desc: 'City of Pearls' },
  { name: 'Pune',      flag: '🏫', desc: 'Oxford of the East' },
  { name: 'Chennai',   flag: '🌊', desc: 'Gateway of South India' },
  { name: 'Kolkata',   flag: '🌉', desc: 'City of Joy' },
  { name: 'Jaipur',    flag: '🏯', desc: 'Pink City' },
];

function CityLoader({ selectedGraph, onGraphSelect, onNavigate }) {
  const [mode, setMode]           = useState('osm'); // 'osm' | 'dataset'
  const [cityInput, setCityInput] = useState('');
  const [fetching, setFetching]   = useState(false);
  const [fetchStatus, setFetchStatus] = useState(null); // { type: 'success'|'error'|'info', msg }
  const [previewGraph, setPreviewGraph] = useState(null);

  // Dataset mode state
  const [savedGraphs, setSavedGraphs]   = useState([]);
  const [loadingList, setLoadingList]   = useState(false);

  // OSM city cache status
  const [cityStatuses, setCityStatuses] = useState({});

  useEffect(() => {
    loadSavedGraphs();
    loadCityStatuses();
  }, []);

  async function loadSavedGraphs() {
    try {
      setLoadingList(true);
      const res = await graphsAPI.list();
      setSavedGraphs(res.data);
    } catch {
      // silent
    } finally {
      setLoadingList(false);
    }
  }

  async function loadCityStatuses() {
    try {
      const res = await osmAPI.cities();
      const map = {};
      res.data.forEach(c => { map[c.name] = c.cached; });
      setCityStatuses(map);
    } catch {
      // silent — not critical
    }
  }

  async function handleFetchOSM(cityName) {
    const name = (cityName || cityInput).trim();
    if (!name) return;

    try {
      setFetching(true);
      setFetchStatus({ type: 'info', msg: `Fetching road network for "${name}" from OpenStreetMap…` });
      setPreviewGraph(null);

      const res = await osmAPI.fetch(name);
      const { graph, cached } = res.data;

      setPreviewGraph(graph);
      setFetchStatus({
        type: 'success',
        msg: cached
          ? `Loaded cached data for ${graph.cityName} (${graph.nodes.length} nodes, ${graph.edges.length} edges)`
          : `Fetched ${graph.nodes.length} nodes and ${graph.edges.length} edges from OpenStreetMap`
      });
      setCityStatuses(prev => ({ ...prev, [graph.cityName]: true }));
      await loadSavedGraphs();

    } catch (err) {
      setFetchStatus({
        type: 'error',
        msg: err.response?.data?.error || `Failed: ${err.message}`
      });
    } finally {
      setFetching(false);
    }
  }

  async function handleLoadSeed() {
    try {
      setFetching(true);
      setFetchStatus({ type: 'info', msg: 'Loading sample Delhi dataset…' });
      const res = await graphsAPI.seed();
      setPreviewGraph(res.data);
      setFetchStatus({ type: 'success', msg: `Loaded sample city: ${res.data.cityName} (${res.data.nodes.length} locations)` });
      await loadSavedGraphs();
    } catch (err) {
      setFetchStatus({ type: 'error', msg: 'Failed to load sample data: ' + err.message });
    } finally {
      setFetching(false);
    }
  }

  function handleSelectGraph(graph) {
    onGraphSelect(graph);
    setPreviewGraph(graph);
    setFetchStatus({ type: 'success', msg: `Loaded: ${graph.cityName} (${graph.nodes.length} nodes, ${graph.edges.length} edges)` });
  }

  function handleUseGraph() {
    if (!previewGraph) return;
    onGraphSelect(previewGraph);
    onNavigate('dashboard');
  }

  const sourceLabel = { osm: 'OpenStreetMap', seed: 'Sample Data', manual: 'Manual' };
  const sourceBadgeColor = { osm: '#0d47a1', seed: '#1b5e20', manual: '#424242' };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Load City Data</div>
        {previewGraph && (
          <button className="btn btn-primary" onClick={handleUseGraph}>
            ✓ Use {previewGraph.cityName} → Continue to Dashboard
          </button>
        )}
      </div>

      <div className="page-content">
        {/* Mode tabs */}
        <div className="mode-tabs">
          <button
            className={`mode-tab ${mode === 'osm' ? 'active' : ''}`}
            onClick={() => setMode('osm')}
          >
            <span className="mode-tab-icon">🌐</span>
            <div>
              <div className="mode-tab-title">OpenStreetMap Mode</div>
              <div className="mode-tab-sub">Fetch live road network for any city</div>
            </div>
          </button>
          <button
            className={`mode-tab ${mode === 'dataset' ? 'active' : ''}`}
            onClick={() => setMode('dataset')}
          >
            <span className="mode-tab-icon">🗄️</span>
            <div>
              <div className="mode-tab-title">Saved Datasets</div>
              <div className="mode-tab-sub">Load a graph from your database</div>
            </div>
          </button>
        </div>

        {/* Status message */}
        {fetchStatus && (
          <div className={`alert alert-${fetchStatus.type === 'success' ? 'success' : fetchStatus.type === 'error' ? 'error' : 'info'}`}
               style={{ marginBottom: 20 }}>
            {fetching && <span className="spinner" style={{ marginRight: 8, verticalAlign: 'middle' }} />}
            {fetchStatus.msg}
          </div>
        )}

        <div className="two-col" style={{ alignItems: 'start', gap: 24 }}>

          {/* Left panel — input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {mode === 'osm' && (
              <>
                {/* City text input */}
                <div className="card">
                  <div className="card-title">Enter City Name</div>
                  <div className="form-group">
                    <label className="form-label">City</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="form-input"
                        placeholder="e.g. Mumbai, Pune, Bangalore..."
                        value={cityInput}
                        onChange={e => setCityInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleFetchOSM()}
                        disabled={fetching}
                      />
                      <button
                        className="btn btn-primary"
                        onClick={() => handleFetchOSM()}
                        disabled={fetching || !cityInput.trim()}
                        style={{ whiteSpace: 'nowrap' }}
                      >
                        {fetching
                          ? <><span className="spinner" /> Fetching…</>
                          : '⬇ Fetch'}
                      </button>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                      First fetch downloads from OpenStreetMap (~10–30s). Results are cached locally.
                    </div>
                  </div>
                </div>

                {/* Preset city buttons */}
                <div className="card">
                  <div className="card-title">Quick Select — Preset Cities</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {PRESET_CITIES.map(city => (
                      <button
                        key={city.name}
                        className="city-preset-btn"
                        onClick={() => handleFetchOSM(city.name)}
                        disabled={fetching}
                      >
                        <span className="city-preset-flag">{city.flag}</span>
                        <div>
                          <div className="city-preset-name">
                            {city.name}
                            {cityStatuses[city.name] && (
                              <span className="city-cached-dot" title="Cached in database">●</span>
                            )}
                          </div>
                          <div className="city-preset-desc">{city.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 10 }}>
                    <span style={{ color: '#2e7d32', fontWeight: 600 }}>●</span> = already cached in your database
                  </div>
                </div>
              </>
            )}

            {mode === 'dataset' && (
              <div className="card">
                <div className="card-title">
                  Saved City Graphs
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ float: 'right', marginTop: -4 }}
                    onClick={loadSavedGraphs}
                  >
                    ↻ Refresh
                  </button>
                </div>

                {loadingList && (
                  <div style={{ textAlign: 'center', padding: 20 }}>
                    <span className="spinner" />
                  </div>
                )}

                {!loadingList && savedGraphs.length === 0 && (
                  <div>
                    <div className="alert alert-info" style={{ marginBottom: 12 }}>
                      No saved graphs found. Use OpenStreetMap mode to fetch a city, or load sample data below.
                    </div>
                    <button className="btn btn-success" onClick={handleLoadSeed} disabled={fetching}>
                      {fetching ? <span className="spinner" /> : '⬇'} Load Sample Delhi Data
                    </button>
                  </div>
                )}

                {savedGraphs.map(g => (
                  <div
                    key={g._id}
                    className={`dataset-item ${previewGraph?._id === g._id ? 'selected' : ''}`}
                    onClick={() => handleSelectGraph(g)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="dataset-icon">
                        {g.source === 'osm' ? '🌐' : g.source === 'seed' ? '📦' : '✏️'}
                      </div>
                      <div>
                        <div className="dataset-name">{g.cityName}</div>
                        <div className="dataset-meta">
                          {g.nodes?.length ?? '?'} nodes · {g.edges?.length ?? '?'} edges
                          <span
                            className="source-badge"
                            style={{ background: sourceBadgeColor[g.source] || '#424242' }}
                          >
                            {sourceLabel[g.source] || 'Unknown'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {new Date(g.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* OSM Explanation card */}
            <div className="card" style={{ borderLeft: '3px solid var(--color-blue)' }}>
              <div className="card-title">How it works</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
                {mode === 'osm' ? (
                  <>
                    <strong>1.</strong> City name resolves to GPS coordinates<br />
                    <strong>2.</strong> Overpass API fetches road network + POIs (5km radius)<br />
                    <strong>3.</strong> Road intersections + landmarks become graph nodes<br />
                    <strong>4.</strong> Roads become weighted edges (km distance)<br />
                    <strong>5.</strong> Demand assigned by location type (mall → 500, hospital → 250…)<br />
                    <strong>6.</strong> Graph saved to MongoDB for instant future loads
                  </>
                ) : (
                  <>
                    <strong>Dataset mode</strong> loads pre-fetched or manually created graphs directly from your MongoDB database.<br /><br />
                    Switch to <strong>OpenStreetMap mode</strong> to add new cities.
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right panel — preview map */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="card-title" style={{ margin: 0 }}>
                  {previewGraph ? `Preview — ${previewGraph.cityName}` : 'Map Preview'}
                </span>
                {previewGraph && (
                  <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-secondary)' }}>
                    <span><strong className="mono">{previewGraph.nodes.length}</strong> nodes</span>
                    <span><strong className="mono">{previewGraph.edges.length}</strong> edges</span>
                    <span>
                      <strong className="mono">
                        {previewGraph.nodes.reduce((s, n) => s + n.demand, 0).toLocaleString()}
                      </strong> EV/day demand
                    </span>
                  </div>
                )}
              </div>
              <div style={{ height: 480 }}>
                <CityMap graph={previewGraph || null} />
              </div>
            </div>

            {previewGraph && (
              <div className="card">
                <div className="card-title">Location Category Distribution</div>
                <NodeTypeChart nodes={previewGraph.nodes} />
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// Small inline bar chart for node type distribution
function NodeTypeChart({ nodes }) {
  const counts = {};
  const demands = {};
  for (const n of nodes) {
    counts[n.type] = (counts[n.type] || 0) + 1;
    demands[n.type] = (demands[n.type] || 0) + n.demand;
  }

  const TYPE_COLORS = {
    mall: '#1565c0', metro: '#00695c', hospital: '#c62828',
    college: '#6a1b9a', office: '#283593', market: '#424242',
    park: '#558b2f', residential: '#2e7d32', intersection: '#e65100'
  };

  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const maxCount = Math.max(...rows.map(r => r[1]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {rows.map(([type, count]) => (
        <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 120, fontSize: 11, color: 'var(--text-secondary)', flexShrink: 0, textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
            {formatCategory(type)}
          </div>
          <div style={{ flex: 1, height: 16, background: 'var(--bg-primary)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${(count / maxCount) * 100}%`,
              background: TYPE_COLORS[type] || '#64748b',
              borderRadius: 3,
              transition: 'width 0.4s ease'
            }} />
          </div>
          <div style={{ width: 28, fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', textAlign: 'right' }}>
            {count}
          </div>
          <div style={{ width: 60, fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', textAlign: 'right' }}>
            {demands[type].toLocaleString()}
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
        <span style={{ width: 28 }}>#</span>
        <span style={{ width: 60, textAlign: 'right' }}>EV/day</span>
      </div>
    </div>
  );
}

export default CityLoader;
