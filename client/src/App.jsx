import { useEffect, useState } from 'react'
import './App.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
const statuses = ['open', 'in_progress', 'resolved', 'closed']
const categories = ['bug', 'outage', 'security', 'performance', 'other']
const priorities = ['low', 'medium', 'high', 'critical']
const statusLabels = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
}
const priorityLabels = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

function readSession() {
  try {
    return JSON.parse(localStorage.getItem('incident-session')) || null
  } catch {
    return null
  }
}

async function request(path, { token, ...options } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Request failed')
  return data
}

function App() {
  const [session, setSession] = useState(readSession)
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [incidents, setIncidents] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [engineers, setEngineers] = useState([])
  const [engineerError, setEngineerError] = useState('')
  const [actionError, setActionError] = useState('')
  const [incidentForm, setIncidentForm] = useState({
    title: '', description: '', category: 'other', priority: 'medium',
  })
  const [creating, setCreating] = useState(false)
  const [updating, setUpdating] = useState('')

  useEffect(() => {
    if (!session) return undefined
    let active = true
    request('/incidents', { token: session.token })
      .then((data) => { if (active) setIncidents(data) })
      .catch((error) => { if (active) setListError(error.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [session, refreshKey])

  useEffect(() => {
    if (!session || session.user.role !== 'engineer') {
      return undefined
    }
    let active = true
    request('/users/engineers', { token: session.token })
      .then((data) => { if (active) setEngineers(data) })
      .catch((error) => { if (active) setEngineerError(error.message) })
    return () => { active = false }
  }, [session])

  async function handleAuth(event) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      const data = await request(`/auth/${authMode === 'register' ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(authMode === 'register'
          ? authForm
          : { email: authForm.email, password: authForm.password }),
      })
      const nextSession = { token: data.token, user: data.user }
      localStorage.setItem('incident-session', JSON.stringify(nextSession))
      setSession(nextSession)
      setLoading(true)
      setListError('')
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem('incident-session')
    setSession(null)
    setIncidents([])
    setEngineers([])
    setStatusFilter('')
  }

  async function handleCreate(event) {
    event.preventDefault()
    setActionError('')
    setCreating(true)
    try {
      await request('/incidents', {
        token: session.token,
        method: 'POST',
        body: JSON.stringify(incidentForm),
      })
      setIncidentForm({ title: '', description: '', category: 'other', priority: 'medium' })
      setListError('')
      setLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setActionError(error.message)
    } finally {
      setCreating(false)
    }
  }

  async function updateIncident(id, path, body) {
    setActionError('')
    setUpdating(id)
    try {
      const updated = await request(`/incidents/${id}/${path}`, {
        token: session.token,
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      setIncidents((current) => current
        .map((item) => item._id === id ? updated : item))
      setListError('')
      setLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setActionError(error.message)
    } finally {
      setUpdating('')
    }
  }

  if (!session) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow">INCIDENT DESK</p>
          <h1>{authMode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="muted">Keep track of issues and service requests.</p>
          <form onSubmit={handleAuth}>
            {authMode === 'register' && (
              <label>Name<input required value={authForm.name} onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })} /></label>
            )}
            <label>Email<input required type="email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} /></label>
            <label>Password<input required type="password" minLength={authMode === 'register' ? 8 : undefined} value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} /></label>
            {authError && <p className="error" role="alert">{authError}</p>}
            <button className="primary" disabled={authLoading}>{authLoading ? 'Please wait…' : authMode === 'login' ? 'Log in' : 'Register'}</button>
          </form>
          <p className="switch-auth">
            {authMode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
            <button className="text-button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError('') }}>
              {authMode === 'login' ? 'Create an account' : 'Log in'}
            </button>
          </p>
        </section>
      </main>
    )
  }

  const isEngineer = session.user.role === 'engineer'
  const visibleIncidents = incidents.filter((incident) => !statusFilter || incident.status === statusFilter)
  const counts = {
    total: incidents.length,
    ...Object.fromEntries(statuses.map((status) => [
      status,
      incidents.filter((incident) => incident.status === status).length,
    ])),
  }
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">Incident Desk<span>ISSUE TRACKING</span></a>
        <div className="user-info">
          <span>{session.user.name} <small>{session.user.role}</small></span>
          <button className="secondary" onClick={logout}>Log out</button>
        </div>
      </header>

      <section className="intro">
        <div><p className="eyebrow">YOUR WORKSPACE</p><h1>Incidents</h1><p className="muted">{isEngineer ? 'Review and manage reported incidents.' : 'Report an issue and follow its progress.'}</p></div>
      </section>

      <section className="summary-grid" aria-label="Incident summary">
        <article className="summary-card"><span>Total incidents</span><strong>{counts.total}</strong></article>
        {statuses.map((status) => (
          <article className={`summary-card summary-${status}`} key={status}>
            <span>{statusLabels[status]}</span><strong>{counts[status]}</strong>
          </article>
        ))}
      </section>

      <section className="content-grid">
        <div className="panel incident-panel">
          <div className="panel-heading">
            <div><h2>{isEngineer ? 'All incidents' : 'Your incidents'}</h2><p className="muted">Track the latest updates</p></div>
            <label className="filter-label">Status
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
              </select>
            </label>
          </div>
          {listError && <p className="error" role="alert">{listError}</p>}
          {loading ? <p className="state">Loading incidents…</p> : listError ? null : visibleIncidents.length === 0 ? <p className="state">{statusFilter ? `No ${statusLabels[statusFilter].toLowerCase()} incidents.` : 'No incidents found. Create one to get started.'}</p> : (
            <div className="incident-list">
              {visibleIncidents.map((incident) => (
                <article className={`incident priority-${incident.priority}`} key={incident._id}>
                  <div className="incident-title">
                    <div><h3>{incident.title}</h3><p>{incident.description}</p></div>
                    <span className={`badge ${incident.priority}`}>{priorityLabels[incident.priority] || incident.priority}</span>
                  </div>
                  <div className="incident-meta">
                    <span className="category">{incident.category[0].toUpperCase() + incident.category.slice(1)}</span>
                    <span className={`status status-${incident.status}`}>{statusLabels[incident.status] || incident.status}</span>
                    <time className="created-date" dateTime={incident.createdAt}>{new Date(incident.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</time>
                    {isEngineer && <label className="inline-control">Status
                      <select disabled={updating === incident._id} value={incident.status} onChange={(event) => updateIncident(incident._id, 'status', { status: event.target.value })}>
                        {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
                      </select>
                    </label>}
                    {isEngineer && engineers.length > 0 && <label className="inline-control">Assign to
                      <select disabled={updating === incident._id} value={incident.assignedTo || ''} onChange={(event) => event.target.value && updateIncident(incident._id, 'assign', { assignedTo: event.target.value })}>
                        <option value="">Unassigned</option>
                        {engineers.map((engineer) => <option key={engineer.id} value={engineer.id}>{engineer.name}</option>)}
                      </select>
                    </label>}
                  </div>
                </article>
              ))}
            </div>
          )}
          {engineerError && <p className="error" role="alert">{engineerError}</p>}
          {actionError && <p className="error" role="alert">{actionError}</p>}
        </div>

        <aside className="panel create-panel">
          <h2>Report an incident</h2>
          <p className="muted">Share the details so the team can help.</p>
          <form onSubmit={handleCreate}>
            <label>Title<input required value={incidentForm.title} onChange={(event) => setIncidentForm({ ...incidentForm, title: event.target.value })} /></label>
            <label>Description<textarea required rows="5" value={incidentForm.description} onChange={(event) => setIncidentForm({ ...incidentForm, description: event.target.value })} /></label>
            <label>Category<select value={incidentForm.category} onChange={(event) => setIncidentForm({ ...incidentForm, category: event.target.value })}>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
            <label>Priority<select value={incidentForm.priority} onChange={(event) => setIncidentForm({ ...incidentForm, priority: event.target.value })}>{priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select></label>
            {actionError && <p className="error" role="alert">{actionError}</p>}
            <button className="primary" disabled={creating}>{creating ? 'Submitting…' : 'Submit incident'}</button>
          </form>
        </aside>
      </section>
    </main>
  )
}

export default App
