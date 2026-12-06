import { Navigate, Route, Routes } from 'react-router-dom'

import { useAuth } from './auth/AuthContext.jsx'
import AppShell from './components/AppShell.jsx'
import { DocumentProvider } from './documents/DocumentContext.jsx'
import AssistantPage from './pages/AssistantPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import ComparisonPage from './pages/ComparisonPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import DocumentsPage from './pages/DocumentsPage.jsx'
import RecommendationsPage from './pages/RecommendationsPage.jsx'

function PageLoader() {
  return (
    <div className="full-page-loader">
      <span className="spinner" />
      <span>Preparing your workspace…</span>
    </div>
  )
}

function ProtectedWorkspace() {
  const { token, isLoading } = useAuth()
  if (isLoading) return <PageLoader />
  if (!token) return <Navigate to="/login" replace />

  return (
    <DocumentProvider>
      <AppShell />
    </DocumentProvider>
  )
}

function PublicOnly({ children }) {
  const { token, isLoading } = useAuth()
  if (isLoading) return <PageLoader />
  return token ? <Navigate to="/" replace /> : children
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <AuthPage mode="login" />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <AuthPage mode="register" />
          </PublicOnly>
        }
      />
      <Route element={<ProtectedWorkspace />}>
        <Route index element={<DashboardPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/comparison" element={<ComparisonPage />} />
        <Route path="/recommendations" element={<RecommendationsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
