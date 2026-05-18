import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert } from 'lucide-react';

const STATUS_STYLE = {
  PENDING:     'bg-yellow-100 text-yellow-800',
  ASSIGNED:    'bg-blue-100 text-blue-800',
  IN_PROGRESS: 'bg-indigo-100 text-indigo-800',
  COMPLETED:   'bg-green-100 text-green-800',
  REDO:        'bg-red-100 text-red-800',
  CLOSED:      'bg-gray-100 text-gray-700',
};

export default function TaskList() {
  const [tasks, setTasks]           = useState([]);
  const [highRiskIds, setHighRiskIds] = useState(new Set()); // task IDs from high-risk visits
  const { user } = useAuth();
  const [regions, setRegions]  = useState([]);
  const [users, setUsers]      = useState([]);

  // form state
  const [title, setTitle]           = useState('');
  const [desc, setDesc]             = useState('');
  const [region, setRegion]         = useState('');
  const [media, setMedia]           = useState(null);
  const [assigneeId, setAssigneeId] = useState('');

  // filter state
  const [statusFilter, setStatusFilter]       = useState('');
  const [showHighRiskOnly, setShowHighRiskOnly] = useState(false);

  const fetchTasks = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.append('status', statusFilter);
    const res = await api.get(`/tasks/?${params.toString()}`);
    setTasks(res.data.results ?? res.data);
  }, [statusFilter]);

  // Load high-risk visit task IDs (scoped by role)
  const fetchHighRiskVisits = useCallback(async () => {
    try {
      const res = await api.get('/visits/?risk_flag=HIGH');
      const visits = res.data.results ?? res.data;
      setHighRiskIds(new Set(visits.map(v => v.task)));
    } catch (err) {
      console.error('Could not load high risk visits', err);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    fetchHighRiskVisits();

    if (user?.role === 'Admin') {
      api.get('/accounts/regions/').then(r => setRegions(r.data.results ?? r.data));
    } else if (user?.role === 'Regional Manager') {
      api.get('/accounts/users/').then(r =>
        setUsers((r.data.results ?? r.data).filter(u => u.role_name === 'Team Leader' && u.region_name === user.region_name))
      );
    } else if (user?.role === 'Team Leader') {
      api.get('/accounts/users/').then(r =>
        setUsers((r.data.results ?? r.data).filter(u => u.role_name === 'Field Agent' && u.region_name === user.region_name))
      );
    }
  }, [user, fetchTasks, fetchHighRiskVisits]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', desc);
    formData.append('region', user?.role === 'Admin' ? region : user.region);
    if (assigneeId) formData.append('assignee_id', assigneeId);
    if (media) formData.append('media', media);
    try {
      await api.post('/tasks/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      fetchTasks();
      setTitle(''); setDesc(''); setRegion(''); setMedia(null); setAssigneeId('');
      alert('Task Created Successfully!');
    } catch (err) { alert('Failed to create task'); }
  };

  // Apply high-risk filter client-side
  const visibleTasks = showHighRiskOnly
    ? tasks.filter(t => highRiskIds.has(t.id))
    : tasks;

  return (
    <div>
      {/* ── Header + Filters ───────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold">Task Workflow Management</h1>

        <div className="flex items-center gap-3">
          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="border p-2 rounded text-sm focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="REDO">Redo</option>
            <option value="CLOSED">Closed</option>
          </select>

          {/* High Risk toggle — only for RM / TL / Admin */}
          {['Admin', 'Regional Manager', 'Team Leader'].includes(user?.role) && (
            <button
              onClick={() => setShowHighRiskOnly(p => !p)}
              className={`flex items-center gap-2 px-4 py-2 rounded text-sm font-medium border transition ${
                showHighRiskOnly
                  ? 'bg-red-600 text-white border-red-600 shadow'
                  : 'bg-white text-red-600 border-red-300 hover:bg-red-50'
              }`}
            >
              <ShieldAlert size={15} />
              AI High Risk Only
              {highRiskIds.size > 0 && (
                <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold ${
                  showHighRiskOnly ? 'bg-white text-red-600' : 'bg-red-600 text-white'
                }`}>
                  {highRiskIds.size}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* ── Active High Risk Filter Banner ─────────────────────────── */}
      {showHighRiskOnly && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-sm text-red-700">
          <ShieldAlert size={16} />
          Showing only tasks with AI-flagged HIGH risk visits. Click the button above to clear.
        </div>
      )}

      {/* ── Create Task Form (Admin / RM / TL) ─────────────────────── */}
      {(user?.role === 'Admin' || user?.role === 'Regional Manager' || user?.role === 'Team Leader') && (
        <div className="bg-white p-6 rounded-xl shadow-sm border mb-6">
          <h2 className="font-bold text-lg mb-4">Create New Task ({user.role})</h2>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <input required placeholder="Task Title" value={title} onChange={e => setTitle(e.target.value)}
              className="border p-2 rounded w-full focus:ring-2 focus:ring-blue-500" />
            <textarea required placeholder="Description of the task..." value={desc} onChange={e => setDesc(e.target.value)}
              className="border p-2 rounded w-full h-24 focus:ring-2 focus:ring-blue-500" />

            {user?.role === 'Admin' && (
              <select required value={region} onChange={e => setRegion(e.target.value)}
                className="border p-2 rounded w-full focus:ring-2 focus:ring-blue-500">
                <option value="">Select Target Region...</option>
                {regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            )}

            {(user?.role === 'Regional Manager' || user?.role === 'Team Leader') && (
              <select value={assigneeId} onChange={e => setAssigneeId(e.target.value)}
                className="border p-2 rounded w-full focus:ring-2 focus:ring-blue-500">
                <option value="">
                  -- Assign to {user?.role === 'Regional Manager' ? 'Team Leader' : 'Field Agent'} (Optional) --
                </option>
                {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
              </select>
            )}

            <div className="w-full border p-2 rounded bg-white flex items-center">
              <label className="text-sm text-gray-500 mr-4 font-medium">Attach Media:</label>
              <input type="file" onChange={e => setMedia(e.target.files[0])} className="w-full text-sm" />
            </div>

            <button type="submit" className="bg-blue-600 text-white px-4 py-3 rounded w-full font-medium hover:bg-blue-700">
              {user?.role === 'Admin' ? 'Create Task & Route to Region' : 'Create & Assign Task'}
            </button>
          </form>
        </div>
      )}

      {/* ── Task Table ──────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {visibleTasks.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            {showHighRiskOnly ? 'No high-risk tasks in your scope.' : 'No tasks found.'}
          </div>
        ) : (
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-4">Title</th>
                <th className="p-4">Region</th>
                <th className="p-4">Status</th>
                <th className="p-4">AI Risk</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleTasks.map(t => {
                const isHighRisk = highRiskIds.has(t.id);
                return (
                  <tr key={t.id}
                    className={`border-b transition-colors ${isHighRisk ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-gray-50'}`}
                  >
                    <td className="p-4 font-medium">
                      {t.title}
                      {isHighRisk && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-red-600 font-bold">
                          <ShieldAlert size={12} /> HIGH RISK
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-gray-500">{t.region_name || '—'}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_STYLE[t.status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="p-4">
                      {isHighRisk ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-200">
                          HIGH
                        </span>
                      ) : (
                        <span className="text-gray-300 text-xs">—</span>
                      )}
                    </td>
                    <td className="p-4">
                      <Link to={`/tasks/${t.id}`}
                        className={`text-sm px-3 py-1 rounded transition ${
                          isHighRisk
                            ? 'bg-red-600 text-white hover:bg-red-700'
                            : 'text-blue-600 underline hover:text-blue-800'
                        }`}>
                        View Workflow
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
