import {
  CarFront,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Sparkles,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext.jsx'
import HyundaiAILogo from './HyundaiAILogo.jsx'

const navigation = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
  { label: 'AI Assistant', to: '/assistant', icon: MessageSquareText },
  { label: 'Documents', to: '/documents', icon: FileText },
  { label: 'Vehicle comparison', to: '/comparison', icon: GitCompareArrows },
  { label: 'Recommendations', to: '/recommendations', icon: Sparkles },
]

const titles = {
  '/': 'Dashboard',
  '/assistant': 'AI Assistant',
  '/documents': 'Documents',
  '/comparison': 'Vehicle comparison',
  '/recommendations': 'Recommendations',
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const title = titles[location.pathname] || 'Dashboard'
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Driver'

  return (
    <div className="workspace">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand-row">
          <HyundaiAILogo />
          <button
            className="icon-button mobile-menu-close"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-help">
          <div className="help-icon"><CarFront size={20} /></div>
          <strong>Explore with confidence</strong>
          <p>Find brochure-backed details for your next drive.</p>
        </div>
        <button className="logout-button" type="button" onClick={logout}>
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
        <div className="sidebar-user">
          <div className="avatar">{firstName.slice(0, 1).toUpperCase()}</div>
          <div className="sidebar-user-copy">
            <strong>{user?.name || 'Hyundai driver'}</strong>
            <span>{user?.email || 'Signed in'}</span>
          </div>
        </div>
      </aside>

      {menuOpen && <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}

      <div className="workspace-main">
        <header className="topbar">
          <button
            className="icon-button mobile-menu-open"
            type="button"
            aria-label="Open navigation"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={21} />
          </button>
          <div className="topbar-title">
            <span>Hyundai AI Automotive Assistant</span>
            <h1>{title}</h1>
          </div>
          <div className="topbar-right">
            <span className="secure-label"><span className="secure-dot" />Secure workspace</span>
            <div className="avatar topbar-avatar">{firstName.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
