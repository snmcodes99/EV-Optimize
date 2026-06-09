import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { formatCategory } from '../utils/labels';

// Colors for different node types — matches the badges in CSS
const typeColors = {
  mall:         '#1565c0',
  college:      '#6a1b9a',
  hospital:     '#c62828',
  residential:  '#2e7d32',
  intersection: '#e65100',
  metro:        '#00695c',
  market:       '#424242',
  office:       '#283593',
  park:         '#558b2f',
};

// Radius proportional to demand
function demandRadius(demand) {
  if (demand > 400) return 14;
  if (demand > 250) return 11;
  if (demand > 100) return 8;
  return 6;
}

// Fit map bounds to the graph nodes
function MapFitter({ nodes }) {
  const map = useMap();
  useEffect(() => {
    if (!nodes || nodes.length === 0) return;
    const lats = nodes.map(n => n.lat);
    const lons = nodes.map(n => n.lon);
    const bounds = [
      [Math.min(...lats) - 0.01, Math.min(...lons) - 0.01],
      [Math.max(...lats) + 0.01, Math.max(...lons) + 0.01]
    ];
    map.fitBounds(bounds);
  }, [nodes, map]);
  return null;
}

function CityMap({ graph, stationIds = [], stationDetails = null, onNodeClick = null, mode = 'auto', candidateNodes = [] }) {
  if (!graph || !graph.nodes || graph.nodes.length === 0) {
    return (
      <div className="map-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f6f8' }}>
        <div style={{ color: 'var(--text-muted)', textAlign: 'center' }}>
          <div style={{ fontSize: 32 }}>🗺️</div>
          <div style={{ marginTop: 8, fontSize: 13 }}>No city graph loaded</div>
        </div>
      </div>
    );
  }

  // Build edge lines — map node id to lat/lon
  const nodeById = {};
  graph.nodes.forEach(n => { nodeById[n.id] = n; });

  const stationSet = new Set(stationIds);
  const candidateSet = new Set(candidateNodes);

  // Default center — average of all nodes
  const centerLat = graph.nodes.reduce((s, n) => s + n.lat, 0) / graph.nodes.length;
  const centerLon = graph.nodes.reduce((s, n) => s + n.lon, 0) / graph.nodes.length;

  return (
    // key={graph._id} forces React to fully remount the Leaflet map when the
    // city changes — this fixes the stale viewport / map-doesn't-recenter bug.
    <MapContainer
      key={graph._id || graph.cityName}
      center={[centerLat, centerLon]}
      zoom={12}
      className="map-container"
      style={{ height: '100%', minHeight: 400 }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />

      <MapFitter nodes={graph.nodes} />

      {/* Draw roads (edges) */}
      {(graph.edges || []).map((edge, idx) => {
        const a = nodeById[edge.from];
        const b = nodeById[edge.to];
        if (!a || !b) return null;
        return (
          <Polyline
            key={idx}
            positions={[[a.lat, a.lon], [b.lat, b.lon]]}
            color="#94a3b8"
            weight={2}
            opacity={0.6}
          />
        );
      })}

      {/* Draw nodes */}
      {graph.nodes.map(node => {
        const isStation = stationSet.has(node.id);
        const isCandidate = candidateSet.has(node.id);
        const stationData = stationDetails ? stationDetails.find(s => s.nodeId === node.id) : null;
        
        // Determine color based on mode and state
        let color = typeColors[node.type] || '#64748b';
        if (isStation) {
          color = '#16a34a'; // Green
        } else if (mode === 'manual') {
          if (isCandidate) {
            // If optimization ran (stationIds length > 0), unselected candidates become grey
            color = stationIds.length > 0 ? '#64748b' : '#3b82f6'; // Blue before run, Grey after
          } else {
            // Dim non-candidate nodes slightly in manual mode
            color = '#cbd5e1'; 
          }
        }

        const radius = isStation ? 16 : (isCandidate && mode === 'manual' ? 12 : demandRadius(node.demand));

        return (
          <CircleMarker
            key={node.id}
            center={[node.lat, node.lon]}
            radius={radius}
            pathOptions={{
              fillColor: color,
              fillOpacity: isStation ? 0.9 : (isCandidate ? 0.8 : 0.4),
              color: isStation ? '#15803d' : (isCandidate && mode === 'manual' && stationIds.length === 0 ? '#1d4ed8' : color),
              weight: isStation ? 3 : (isCandidate ? 2 : 1)
            }}
            eventHandlers={{
              click: () => onNodeClick && onNodeClick(node.id)
            }}
          >
            <Popup>
              <div style={{ fontSize: 13, minWidth: 180 }}>
                {isStation && (
                  <div style={{ background: '#dcfce7', color: '#15803d', padding: '3px 6px', borderRadius: 3, fontSize: 11, fontWeight: 600, marginBottom: 6 }}>
                    ⚡ CHARGING STATION
                  </div>
                )}
                {isCandidate && !isStation && mode === 'manual' && (
                  <div style={{ background: '#dbeafe', color: '#1d4ed8', padding: '3px 6px', borderRadius: 3, fontSize: 11, fontWeight: 600, marginBottom: 6 }}>
                    🎯 CANDIDATE SITE
                  </div>
                )}
                <strong>{node.name}</strong><br />
                <span style={{ color: '#64748b' }}>{formatCategory(node.type)}</span><br />
                <span style={{ fontFamily: 'monospace' }}>Demand: {node.demand} EV/day</span><br />
                {isStation && stationData && (
                  <>
                    <span style={{ fontFamily: 'monospace', fontSize: 12 }}>
                      Load: {Math.round(stationData.stationLoad || stationData.demandCovered)} EV/day
                    </span><br />
                    <span style={{ fontFamily: 'monospace', fontSize: 12 }}>
                      Capacity used: {(stationData.capacityUsedPct || 0).toFixed(1)}%
                    </span><br />
                  </>
                )}
                <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a3b8' }}>
                  {node.lat.toFixed(4)}, {node.lon.toFixed(4)}
                </span>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}

export default CityMap;
