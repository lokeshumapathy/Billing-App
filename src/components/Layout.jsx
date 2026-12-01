import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import './Layout.css'

// roles: who can see this menu item
const navItems = [
  { to: '/', label: 'Dashboard', icon: '⌂', end: true, roles: ['Admin'] },
  { to: '/billing', label: 'Billing', icon: '🛒', roles: ['Admin', 'Staff'] },
  { to: '/products', label: 'Products', icon: '📦', roles: ['Admin', 'Staff'] },
  { to: '/customers', label: 'Customers', icon: '👤', roles: ['Admin', 'Staff'] },
  { to: '/sales', label: 'Sales History', icon: '🧾', roles: ['Admin'] },
  { to: '/my-sales', label: 'My Sales Today', icon: '🧾', roles: ['Staff'] },
  { to: '/settings', label: 'Settings', icon: '⚙', roles: ['Admin'] },
]

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const visibleItems = navItems.filter(i => i.roles.includes(user?.role))

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={'layout' + (collapsed ? ' sidebar-collapsed' : '')}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          {!collapsed && <h1 className="sidebar-title">Grocery<br />Billing</h1>}
          <button
            className="sidebar-toggle"
            onClick={() => setCollapsed(c => !c)}
            title={collapsed ? 'Expand menu' : 'Collapse menu'}
          >
            {collapsed ? '»' : '«'}
          </button>
        </div>
        <nav className="sidebar-nav">
          {visibleItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => 'sidebar-link' + (isActive ? ' active' : '')}
              title={collapsed ? item.label : undefined}
            >
              <span className="sidebar-icon">{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          {!collapsed && (
            <div className="sidebar-user-info">
              <strong>{user?.fullName || user?.username}</strong>
              <span>{user?.role}</span>
            </div>
          )}
          {!collapsed && (
            <NavLink to="/change-password" className="sidebar-password-link">Change my password</NavLink>
          )}
          <button className="sidebar-logout" onClick={handleLogout} title="Sign out">
            {collapsed ? '⏻' : 'Sign out'}
          </button>
        </div>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
