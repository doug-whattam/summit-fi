import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Expenses from './pages/Expenses';
import Income from './pages/Income';
import Investments from './pages/Investments';
import HoldingDetail from './pages/HoldingDetail';
import Property from './pages/Property';
import Scenarios from './pages/Scenarios';
import Articles from './pages/Articles';
import About from './pages/About';
import Settings from './pages/Settings';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="income" element={<Income />} />
          <Route path="investments" element={<Investments />} />
          <Route path="investments/:holdingId" element={<HoldingDetail />} />
          <Route path="property" element={<Property />} />
          <Route path="scenarios" element={<Scenarios />} />
          <Route path="articles" element={<Articles />} />
          <Route path="about" element={<About />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
