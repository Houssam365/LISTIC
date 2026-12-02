import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import NetworkGraph from './pages/NetworkGraph';
import ProjectDashboard from './pages/ProjectDashboard';
import GlobalDashboard from './pages/GlobalDashboard';
import AdvancedDashboard from './pages/AdvancedDashboard';
import Legal from './pages/Legal';
import useTheme from './lib/useTheme';

function App() {
  const { theme, toggleTheme } = useTheme();

  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-canvas text-ink font-sans">
        <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[70] focus:bg-surface focus:px-4 focus:py-2 focus:text-ink focus:border focus:border-control">
          Aller au contenu
        </a>
        <Navbar theme={theme} toggleTheme={toggleTheme} />
        <main id="contenu">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/chercheurs" element={<Home />} />
          <Route path="/network" element={<NetworkGraph />} />
          <Route path="/projects" element={<ProjectDashboard />} />
          <Route path="/global-stats" element={<GlobalDashboard />} />
          <Route path="/advanced" element={<AdvancedDashboard />} />
          <Route path="/researcher/:id" element={<Dashboard />} />
          <Route path="/mentions-legales" element={<Legal />} />
          <Route path="/confidentialite" element={<Legal />} />
          <Route path="/accessibilite" element={<Legal />} />
        </Routes>
        </main>
      </div>
      </MotionConfig>
    </BrowserRouter>
  );
}

export default App;
