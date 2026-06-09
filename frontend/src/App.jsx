import { useState } from 'react';
import './index.css';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import CityLoader from './pages/CityLoader';
import GraphManager from './pages/GraphManager';
import OptimizePage from './pages/OptimizePage';
import HistoryPage from './pages/HistoryPage';

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [selectedGraph, setSelectedGraph] = useState(null);

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard selectedGraph={selectedGraph} onGraphSelect={setSelectedGraph} onNavigate={setCurrentPage} />;
      case 'cityloader':
        return <CityLoader selectedGraph={selectedGraph} onGraphSelect={setSelectedGraph} onNavigate={setCurrentPage} />;
      case 'graph':
        return <GraphManager selectedGraph={selectedGraph} onGraphSelect={setSelectedGraph} />;
      case 'optimize':
        return <OptimizePage selectedGraph={selectedGraph} onGraphSelect={setSelectedGraph} />;
      case 'history':
        return <HistoryPage selectedGraph={selectedGraph} />;
      default:
        return <Dashboard selectedGraph={selectedGraph} onGraphSelect={setSelectedGraph} onNavigate={setCurrentPage} />;
    }
  };

  return (
    <div className="app-layout">
      <Sidebar currentPage={currentPage} onNavigate={setCurrentPage} />
      <div className="main-content">
        {renderPage()}
      </div>
    </div>
  );
}

export default App;
