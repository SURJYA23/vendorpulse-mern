import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VendorStorefrontPage from './pages/VendorStorefrontPage';
import OrdersPage from './pages/OrdersPage';
import VendorDashboardPage from './pages/VendorDashboardPage';

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <CartProvider>
          <div className="min-h-screen bg-slate-50 text-slate-900">
            <Navbar />
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/vendor/:id" element={<VendorStorefrontPage />} />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute role="customer">
                    <OrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute role="vendor">
                    <VendorDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </CartProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
