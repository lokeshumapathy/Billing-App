import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Billing from './pages/Billing'
import SalesHistory from './pages/SalesHistory'
import MySales from './pages/MySales'
import Products from './pages/Products'
import Customers from './pages/Customers'
import Settings from './pages/Settings'

// Must be logged in
function RequireLogin({ children }) {
  const { isLoggedIn } = useAuth()
  return isLoggedIn ? children : <Navigate to="/login" replace />
}

// Must be Admin; staff get sent to Billing
function RequireAdmin({ children }) {
  const { isAdmin } = useAuth()
  return isAdmin ? children : <Navigate to="/billing" replace />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<RequireLogin><Layout /></RequireLogin>}>
            <Route index element={<RequireAdmin><Dashboard /></RequireAdmin>} />
            <Route path="billing" element={<Billing />} />
            <Route path="products" element={<Products />} />
            <Route path="customers" element={<Customers />} />
            <Route path="my-sales" element={<MySales />} />
            <Route path="sales" element={<RequireAdmin><SalesHistory /></RequireAdmin>} />
            <Route path="settings" element={<RequireAdmin><Settings /></RequireAdmin>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
