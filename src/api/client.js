import axios from 'axios'

// Points at the local .NET API. Change this if you change the backend port.
const API_BASE = 'http://localhost:5050/api'

const client = axios.create({ baseURL: API_BASE })

const STORAGE_KEY = 'grocery-billing-auth'

// Attach the login token to every request
client.interceptors.request.use(config => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (saved?.token) config.headers.Authorization = `Bearer ${saved.token}`
  } catch { /* ignore corrupt storage */ }
  return config
})

// If the token expired / is invalid, send the user back to the login screen.
// If the server says the password must be changed first, send them to that screen.
client.interceptors.response.use(
  r => r,
  err => {
    const isLoginCall = err?.config?.url?.includes('/auth/login')
    if (err?.response?.status === 401 && !isLoginCall) {
      localStorage.removeItem(STORAGE_KEY)
      window.location.href = '/login'
    } else if (err?.response?.status === 403 && err?.response?.data === 'PasswordChangeRequired'
      && !window.location.pathname.endsWith('/change-password')) {
      window.location.href = '/change-password'
    }
    return Promise.reject(err)
  }
)

// Enums now serialize as strings from the backend (e.g. "Loose", "Wholesale", "Cash")
export const UnitType = { Packed: 'Packed', Loose: 'Loose' }
export const CustomerType = { Retail: 'Retail', Wholesale: 'Wholesale' }
export const PaymentStatus = { Paid: 'Paid', PartiallyPaid: 'PartiallyPaid', Unpaid: 'Unpaid' }
export const PaymentMode = { Cash: 'Cash', UPI: 'UPI', Card: 'Card', BankTransfer: 'BankTransfer' }

export const api = {
  // Products
  getProducts: (search) => client.get('/products', { params: { search } }).then(r => r.data),
  getProduct: (id) => client.get(`/products/${id}`).then(r => r.data),
  createProduct: (data) => client.post('/products', data).then(r => r.data),
  updateProduct: (id, data) => client.put(`/products/${id}`, data).then(r => r.data),
  deleteProduct: (id) => client.delete(`/products/${id}`),

  // Customers
  getCustomers: (search, creditOnly) => client.get('/customers', { params: { search, creditOnly } }).then(r => r.data),
  getCustomer: (id) => client.get(`/customers/${id}`).then(r => r.data),
  createCustomer: (data) => client.post('/customers', data).then(r => r.data),
  updateCustomer: (id, data) => client.put(`/customers/${id}`, data).then(r => r.data),
  deleteCustomer: (id) => client.delete(`/customers/${id}`),
  recordPayment: (data) => client.post('/customers/payments', data).then(r => r.data),
  getLedger: (id) => client.get(`/customers/${id}/ledger`).then(r => r.data),

  // Sales
  createSale: (data) => client.post('/sales', data).then(r => r.data),
  getSales: (from, to) => client.get('/sales', { params: { from, to } }).then(r => r.data),
  getSale: (id) => client.get(`/sales/${id}`).then(r => r.data),
  voidSale: (id, reason) => client.post(`/sales/${id}/void`, { reason }).then(r => r.data),
  getDailySummary: (date) => client.get('/sales/summary/daily', { params: { date } }).then(r => r.data),

  // Held bills
  getHeldBills: () => client.get('/heldbills').then(r => r.data),
  holdBill: (data) => client.post('/heldbills', data).then(r => r.data),
  deleteHeldBill: (id) => client.delete(`/heldbills/${id}`),

  getMyRecentSales: () => client.get('/sales/my-recent').then(r => r.data),

  // Auth & users
  login: (username, password) => client.post('/auth/login', { username, password }).then(r => r.data),
  changeOwnPassword: (currentPassword, newPassword) =>
    client.post('/auth/change-password', { currentPassword, newPassword }).then(r => r.data),
  getUsers: () => client.get('/auth/users').then(r => r.data),
  createUser: (data) => client.post('/auth/users', data).then(r => r.data),
  changeUserPassword: (id, newPassword) => client.put(`/auth/users/${id}/password`, { newPassword }),
  deactivateUser: (id) => client.delete(`/auth/users/${id}`),

  // Backup (downloaded as a blob so the login token is sent along)
  getBackupStatus: () => client.get('/backup/status').then(r => r.data),
  downloadBackup: async () => {
    const res = await client.get('/backup/download', { responseType: 'blob' })
    const disposition = res.headers['content-disposition'] || ''
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)
    const fileName = match ? decodeURIComponent(match[1]) : 'grocery-backup.db'
    const url = window.URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  },
  restoreBackup: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return client.post('/backup/restore', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }).then(r => r.data)
  },
}

export default api
