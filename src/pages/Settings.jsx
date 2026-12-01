import { useEffect, useRef, useState } from 'react'
import api from '../api/client'
import { useAuth } from '../auth/AuthContext'


function UserManagement() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState([])
  const [form, setForm] = useState({ fullName: '', username: '', password: '', role: 'Staff' })
  const [msg, setMsg] = useState(null)
  const [err, setErr] = useState(null)

  function load() { api.getUsers().then(setUsers).catch(() => setErr('Could not load users.')) }
  useEffect(load, [])

  async function handleAdd(e) {
    e.preventDefault()
    setErr(null); setMsg(null)
    try {
      await api.createUser(form)
      setMsg(`Login created for ${form.username}.`)
      setForm({ fullName: '', username: '', password: '', role: 'Staff' })
      load()
    } catch (ex) {
      setErr(ex?.response?.data ?? 'Could not create the user.')
    }
  }

  async function handleResetPassword(u) {
    const pw = window.prompt(`New password for ${u.username} (at least 4 characters):`)
    if (!pw) return
    setErr(null); setMsg(null)
    try {
      await api.changeUserPassword(u.id, pw)
      setMsg(`Password changed for ${u.username}.`)
    } catch (ex) {
      setErr(ex?.response?.data ?? 'Could not change the password.')
    }
  }

  async function handleDeactivate(u) {
    if (!window.confirm(`Remove login for ${u.username}? Their past sales stay in the history.`)) return
    setErr(null); setMsg(null)
    try {
      await api.deactivateUser(u.id)
      load()
    } catch (ex) {
      setErr(ex?.response?.data ?? 'Could not remove the user.')
    }
  }

  return (
    <div className="card" style={{ marginTop: 24, maxWidth: 560 }}>
      <h3 style={{ marginBottom: 8 }}>Users & Logins</h3>
      <p style={{ color: 'var(--color-text-muted)', fontSize: 14, marginBottom: 16 }}>
        <strong>Admin</strong> can see everything. <strong>Staff</strong> can bill, manage products and customers,
        and void their own sales from today — but cannot see the Dashboard, Sales History or Settings.
      </p>

      <div>
        {users.map(u => (
          <div className="user-row" key={u.id}>
            <div>
              <strong>{u.fullName || u.username}</strong>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                {u.username} · {u.role}{u.id === me?.id ? ' · (you)' : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 13 }} onClick={() => handleResetPassword(u)}>Change password</button>
              {u.id !== me?.id && (
                <button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 13 }} onClick={() => handleDeactivate(u)}>Remove</button>
              )}
            </div>
          </div>
        ))}
      </div>

      <h3 style={{ margin: '24px 0 10px' }}>Add a login</h3>
      <form onSubmit={handleAdd} style={{ display: 'grid', gap: 10 }}>
        <input type="text" placeholder="Full name (e.g. Ravi Kumar)" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
        <input type="text" placeholder="Username (used to sign in)" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} autoComplete="off" />
        <input type="password" placeholder="Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
        <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
          <option value="Staff">Staff</option>
          <option value="Admin">Admin</option>
        </select>
        <button className="btn btn-primary" type="submit" disabled={!form.username || !form.password}>Add login</button>
      </form>

      {msg && <p style={{ color: 'var(--color-primary-dark)', fontSize: 13, marginTop: 12 }}>{msg}</p>}
      {err && <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: 12 }}>{typeof err === 'string' ? err : JSON.stringify(err)}</p>}
    </div>
  )
}

export default function Settings() {
  const fileInputRef = useRef(null)
  const [restoring, setRestoring] = useState(false)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)

  async function handleDownload() {
    setError(null)
    try {
      await api.downloadBackup()
    } catch {
      setError('Could not download the backup. Check that the backend is running.')
    }
  }

  function handleRestoreClick() {
    setMessage(null)
    setError(null)
    fileInputRef.current?.click()
  }

  async function handleFileSelected(e) {
    const file = e.target.files?.[0]
    if (!file) return

    const confirmed = window.confirm(
      'Restoring will REPLACE all current data (products, customers, sales) with the contents of this backup file. This cannot be undone. Continue?'
    )
    if (!confirmed) {
      e.target.value = ''
      return
    }

    setRestoring(true)
    setError(null)
    setMessage(null)
    try {
      const result = await api.restoreBackup(file)
      setMessage(result.message || 'Restored successfully. Please restart the backend application.')
    } catch (err) {
      setError(err?.response?.data ?? 'Restore failed. Make sure this is a valid backup file and the backend is running.')
    } finally {
      setRestoring(false)
      e.target.value = ''
    }
  }

  return (
    <div>
      <h1>Settings</h1>

      <div className="card" style={{ marginTop: 24, maxWidth: 560 }}>
        <h3 style={{ marginBottom: 8 }}>Backup & Restore</h3>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 14, marginBottom: 20 }}>
          Since all your data lives in a single local file, back it up regularly — e.g. copy it to a USB drive or
          cloud folder at the end of each day. This protects you if the shop PC is lost, damaged, or crashes.
        </p>

        <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
          <button className="btn btn-primary" onClick={handleDownload}>Download Backup</button>
          <button className="btn btn-secondary" onClick={handleRestoreClick} disabled={restoring}>
            {restoring ? 'Restoring...' : 'Restore from Backup'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".db"
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />
        </div>

        {message && (
          <div className="card" style={{ marginTop: 16, background: '#E4F1E9', border: '1px solid var(--color-primary)' }}>
            <strong style={{ color: 'var(--color-primary-dark)' }}>{message}</strong>
          </div>
        )}
        {error && (
          <div className="card" style={{ marginTop: 16, background: '#FCF3F0', border: '1px solid var(--color-danger)' }}>
            <strong style={{ color: 'var(--color-danger)' }}>{typeof error === 'string' ? error : JSON.stringify(error)}</strong>
          </div>
        )}

        <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 16 }}>
          <strong>Important:</strong> after restoring, close and restart the backend application (dotnet run / the
          desktop app) so it reconnects to the restored data cleanly.
        </p>
      </div>

      <UserManagement />
    </div>
  )
}
