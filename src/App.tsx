import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MonthProvider } from './contexts/MonthContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import DailyClosing from './pages/DailyClosing';
import Staff from './pages/Staff';
import Customers from './pages/Customers';
import CustomerStatement from './pages/CustomerStatement';
import Vendors from './pages/Vendors';
import VendorStatement from './pages/VendorStatement';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <MonthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/closing" element={<DailyClosing />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/customers/:name/statement" element={<CustomerStatement />} />
            <Route path="/vendors" element={<Vendors />} />
            <Route path="/vendors/:name/statement" element={<VendorStatement />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </MonthProvider>
  );
}
