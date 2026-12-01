import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function Login() {
  const { login, isLoggedIn, isAdmin, mustChangePassword } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  if (isLoggedIn) return <Navigate to={mustChangePassword ? '/change-password' : isAdmin ? '/' : '/billing'} replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const result = await login(username.trim(), password)
      if (result.mustChangePassword) navigate('/change-password', { replace: true })
      else navigate(result.role === 'Admin' ? '/' : '/billing', { replace: true })
    } catch (err) {
      if (err?.response?.status === 401) setError('Wrong username or password.')
      else setError('Could not reach the billing service. Make sure the backend app is running.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <h1 style={{ marginBottom: 4 }}>Grocery Billing</h1>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: 24 }}>Sign in to continue</p>

        <label className="field-label">Username</label>
        <input type="text" value={username} onChange={e => setUsername(e.target.value)} autoFocus autoComplete="username" />

        <label className="field-label" style={{ marginTop: 14 }}>Password</label>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />

        {error && <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: 12 }}>{error}</p>}

        <button className="btn btn-primary" type="submit" disabled={busy || !username || !password}
          style={{ width: '100%', marginTop: 20, padding: 12 }}>
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
