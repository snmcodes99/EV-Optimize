// Sidebar navigation

function Sidebar({ currentPage, onNavigate }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard',       icon: '⊞',  desc: 'Overview & stats' },
    { id: 'cityloader',label: 'Load City',        icon: '🌐', desc: 'OSM or saved data' },
    { id: 'graph',     label: 'City Graph',       icon: '◎',  desc: 'View & edit demand' },
    { id: 'optimize',  label: 'Run Optimizer',    icon: '▶',  desc: 'Greedy placement' },
    { id: 'history',   label: 'Past Runs',        icon: '☰',  desc: 'Optimization history' },
  ];

  return (
    <nav className="sidebar">
      <div className="sidebar-logo">
        <h1>EV Station Optimizer</h1>
        <div className="subtitle">Urban Infrastructure Planning</div>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-label">Navigation</div>
        {navItems.map(item => (
          <button
            key={item.id}
            className={`sidebar-item ${currentPage === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            <span className="icon">{item.icon}</span>
            <div style={{ flex: 1 }}>
              <div>{item.label}</div>
              {currentPage !== item.id && (
                <div style={{ fontSize: 10, color: 'var(--text-on-dark-2)', fontWeight: 400, marginTop: 1 }}>
                  {item.desc}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>

      <div style={{ marginTop: 'auto', padding: '16px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ fontSize: '11px', color: 'var(--text-on-dark-2)', lineHeight: 1.8 }}>
          <strong style={{ color: 'var(--text-on-dark)' }}>Algorithm Stack</strong><br />
          Dijkstra • Iterative Greedy<br />
          Clustering Penalty • C++ Engine<br />
          OpenStreetMap • MongoDB
        </div>
      </div>
    </nav>
  );
}

export default Sidebar;
