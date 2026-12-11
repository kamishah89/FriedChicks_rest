import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MonthProvider } from './contexts/MonthContext';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './contexts/useAuth';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import DailyClosing from './pages/DailyClosing';
import Staff from './pages/Staff';
import Customers from './pages/Customers';
import CustomerStatement from './pages/CustomerStatement';
import Vendors from './pages/Vendors';
import VendorStatement from './pages/VendorStatement';
import NotFound from './pages/NotFound';
import Activity from './pages/Activity';
import Users from './pages/Users';
import { ChangePassword, Login } from './pages/Login';

export default function App() {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  );
}

function AuthenticatedApp() {
  const { user, loading } = useAuth();

  if (loading) {
    return <main className="grid min-h-screen place-items-center text-sm text-bone-500">Checking your session…</main>;
  }
  if (!user) return <Login />;
  if (user.must_change_password) return <ChangePassword forced />;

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
            <Route path="/activity" element={<Activity />} />
            <Route path="/password" element={<ChangePassword forced={false} />} />
            <Route
              path="/users"
              element={user.role === 'admin' ? <Users /> : <Navigate to="/" replace />}
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </MonthProvider>
  );
}
