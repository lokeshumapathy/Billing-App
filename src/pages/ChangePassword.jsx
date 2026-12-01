import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const MIN_LENGTH = 6

// Used two ways: forced right after signing in with the factory-default password,
// and voluntarily from the "Change my password" link in the sidebar.
export default function ChangePassword() {
  const { changePassword, mustChangePassword, logout, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const home = isAdmin ? '/' : '/billing'
  const tooShort = next.length > 0 && next.length < MIN_LENGTH
  const mismatch = confirm.length > 0 && next !== confirm

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (next.length < MIN_LENGTH) return setError(`New password must be at least ${MIN_LENGTH} characters.`)
    if (next !== confirm) return setError('The two new passwords do not match.')
    setBusy(true)
    try {
      await changePassword(current, next)
      navigate(home, { replace: true })
    } catch (err) {
      const msg = err?.response?.data
      setError(typeof msg === 'string' ? msg : 'Could not change the password. Make sure the backend app is running.')
    } finally {
      setBusy(false)
    }
  }

  function handleSignOut() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <h1 style={{ marginBottom: 4 }}>{mustChangePassword ? 'Set a new password' : 'Change my password'}</h1>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: 24, fontSize: 14 }}>
          {mustChangePassword
            ? 'You signed in with the factory-default password, which anyone could guess. Choose your own password to continue.'
            : 'Enter your current password, then choose a new one.'}
        </p>

        <label className="field-label">Current password</label>
        <input type="password" value={current} onChange={e => setCurrent(e.target.value)} autoFocus autoComplete="current-password" />

        <label className="field-label" style={{ marginTop: 14 }}>New password</label>
        <input type="password" value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" />
        <div className="form-hint" style={tooShort ? { color: 'var(--color-danger)' } : undefined}>
          At least {MIN_LENGTH} characters.
        </div>

        <label className="field-label" style={{ marginTop: 14 }}>Confirm new password</label>
        <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" />
        {mismatch && <div className="form-hint" style={{ color: 'var(--color-danger)' }}>Passwords do not match.</div>}

        {error && <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: 12 }}>{error}</p>}

        <button className="btn btn-primary" type="submit" disabled={busy || !current || !next || !confirm}
          style={{ width: '100%', marginTop: 20, padding: 12 }}>
          {busy ? 'Saving...' : 'Save new password'}
        </button>

        <div style={{ textAlign: 'center', marginTop: 14, fontSize: 13 }}>
          {mustChangePassword
            ? <button type="button" className="link-button" onClick={handleSignOut}>Sign out instead</button>
            : <Link to={home}>Cancel</Link>}
        </div>
      </form>
    </div>
  )
}
