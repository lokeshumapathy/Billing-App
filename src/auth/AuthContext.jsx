import { createContext, useContext, useState } from 'react'
import api from '../api/client'

const STORAGE_KEY = 'grocery-billing-auth'
const AuthContext = createContext(null)

function loadSaved() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') } catch { return null }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadSaved)

  async function login(username, password) {
    const result = await api.login(username, password)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(result))
    setAuth(result)
    return result
  }

  // Change your own password; the server returns a fresh login (without the "must change" flag)
  async function changePassword(currentPassword, newPassword) {
    const result = await api.changeOwnPassword(currentPassword, newPassword)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(result))
    setAuth(result)
    return result
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY)
    setAuth(null)
  }

  const value = {
    user: auth,                       // { token, id, username, fullName, role, mustChangePassword } or null
    isAdmin: auth?.role === 'Admin',
    isLoggedIn: !!auth?.token,
    mustChangePassword: !!auth?.mustChangePassword,
    login,
    changePassword,
    logout,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
