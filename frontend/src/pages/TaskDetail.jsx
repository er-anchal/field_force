import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const RISK_COLORS = {
  HIGH: 'bg-red-100 text-red-700 border-red-300',
  MEDIUM: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  LOW: 'bg-green-100 text-green-700 border-green-300',
};

const RISK_ICONS = { HIGH: '🔴', MEDIUM: '🟡', LOW: '🟢' };

export default function TaskDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [task, setTask] = useState(null);
  const [users, setUsers] = useState([]);
  const [visit, setVisit] = useState(null);
  const [visitLoading, setVisitLoading] = useState(false);

  const [assigneeId, setAssigneeId] = useState('');
  const [comments, setComments] = useState('');
  const [media, setMedia] = useState(null);

  // Visit form state
  const [gps, setGps] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [outcome, setOutcome] = useState('SUCCESS');
  const [visitMsg, setVisitMsg] = useState('');

  const fetchTask = async () => {
    try {
      const res = await api.get(`/tasks/${id}/`);
      setTask(res.data);
    } catch (err) { console.error(err); }
  };

  const fetchVisit = async () => {
    try {
      const res = await api.get(`/visits/?task_id=${id}`);
      const results = res.data;
      setVisit(results.length > 0 ? results[0] : null);
    } catch (err) { /* visit may not exist yet */ }
  };

  const fetchAssignableUsers = async () => {
    if (!task) return;
    if (user?.role === 'Admin') api.get('/accounts/users/').then(r => setUsers((r.data.results ?? r.data).filter(u => u.role_name === 'Regional Manager' && u.region_name === task?.region_name)));
    if (user?.role === 'Regional Manager') api.get('/accounts/users/').then(r => setUsers((r.data.results ?? r.data).filter(u => u.role_name === 'Team Leader' && u.region_name === task?.region_name)));
    if (user?.role === 'Team Leader') api.get('/accounts/users/').then(r => setUsers((r.data.results ?? r.data).filter(u => u.role_name === 'Field Agent' && u.region_name === task?.region_name)));
  };

  useEffect(() => { fetchTask(); fetchVisit(); }, [id]);
  useEffect(() => { if (task) fetchAssignableUsers(); }, [task, user]);

  const handleAssign = async () => {
    if (!assigneeId) { alert('Please select a user from the dropdown.'); return; }
    const formData = new FormData();
    formData.append('assignee_id', assigneeId);
    formData.append('comments', comments);
    if (media) formData.append('media', media);
    try {
      await api.post(`/tasks/${id}/assign/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      fetchTask(); setComments(''); setAssigneeId(''); setMedia(null);
    } catch (err) { alert('Failed to assign task'); }
  };

  const handleStatusUpdate = async (taskStatus) => {
    const formData = new FormData();
    formData.append('status', taskStatus);
    formData.append('comments', comments);
    if (media) formData.append('media', media);
    try {
      await api.post(`/tasks/${id}/update_status/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      fetchTask(); setComments(''); setMedia(null);
    } catch (err) { alert('Failed to update task status'); }
  };

  // ---- VISIT ACTIONS ----
  const handleStartVisit = async () => {
    setVisitLoading(true); setVisitMsg('');
    try {
      const res = await api.post('/visits/start/', { task_id: id, gps_checkin: gps || '0.0, 0.0' });
      setVisit(res.data);
      setVisitMsg('✅ Visit started successfully!');
      fetchTask();
    } catch (err) {
      setVisitMsg('❌ ' + (err.response?.data?.detail || 'Failed to start visit'));
    } finally { setVisitLoading(false); }
  };

  const handleCompleteVisit = async () => {
    if (!visit) return;
    if (!visitNotes.trim()) { setVisitMsg('❌ Please add visit notes before completing.'); return; }
    setVisitLoading(true); setVisitMsg('');
    try {
      const res = await api.post(`/visits/${visit.id}/complete/`, { notes: visitNotes, outcome });
      setVisit(res.data);
      setVisitMsg('✅ Visit completed! AI analysis generated below.');
      fetchTask();
    } catch (err) {
      setVisitMsg('❌ ' + (err.response?.data?.detail || 'Failed to complete visit'));
    } finally { setVisitLoading(false); }
  };

  if (!task) return <div className="p-8 text-gray-500">Loading...</div>;

  const isAgent = user?.role === 'Field Agent';
  const isAuditor = user?.role === 'Auditor';

  return (
    <div className="max-w-6xl mx-auto">
      <button onClick={() => navigate(-1)} className="mb-4 text-gray-500 hover:text-black">← Back to Tasks</button>

      {/* Task Header */}
      <div className="bg-white p-6 rounded-xl border mb-6 shadow-sm">
        <h1 className="text-2xl font-bold mb-2 text-gray-800">{task.title}</h1>
        <p className="mb-4 text-gray-600">{task.description}</p>
        <div className="flex flex-wrap gap-4 text-sm bg-blue-50 p-3 rounded-lg border border-blue-100">
          <p><strong>Region:</strong> {task.region_name}</p>
          <p><strong>Status:</strong> <span className="font-bold uppercase">{task.status}</span></p>
          <p><strong>RM:</strong> {task.rm_assigned_name || 'Unassigned'}</p>
          <p><strong>TL:</strong> {task.tl_assigned_name || 'Unassigned'}</p>
          <p><strong>Agent:</strong> {task.agent_assigned_name || 'Unassigned'}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* ===== LEFT COLUMN: Action Panel ===== */}
        <div className="space-y-6">

          {/* ADMIN ACTIONS */}
          {user?.role === 'Admin' && (
            <div className="bg-white p-6 rounded-xl border shadow-sm space-y-4">
              <h2 className="font-bold text-lg border-b pb-2 text-gray-800">Admin Actions</h2>
              {task.status === 'PENDING' && (
                <div className="bg-gray-50 p-4 rounded-lg border space-y-3">
                  <h3 className="font-semibold text-gray-800 text-sm">Assign to Regional Manager</h3>
                  <select className="w-full border p-2 rounded" value={assigneeId} onChange={e => setAssigneeId(e.target.value)}>
                    <option value="">-- Select Regional Manager --</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                  </select>
                  <textarea placeholder="Comments for RM..." className="w-full border p-2 rounded" value={comments} onChange={e => setComments(e.target.value)} />
                  <input type="file" onChange={e => setMedia(e.target.files[0])} className="w-full border p-2 rounded bg-white" />
                  <button onClick={handleAssign} className="w-full bg-blue-600 text-white p-2 rounded font-medium hover:bg-blue-700">Assign Task</button>
                </div>
              )}
              <div className="bg-gray-50 p-4 rounded-lg border space-y-3">
                <h3 className="font-semibold text-gray-800 text-sm">Admin Override</h3>
                <textarea placeholder="Admin comments..." className="w-full border p-2 rounded" value={comments} onChange={e => setComments(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => handleStatusUpdate('CLOSED')} className="bg-black text-white p-2 rounded text-sm">Mark Approved</button>
                  <button onClick={() => handleStatusUpdate('REDO')} className="bg-red-600 text-white p-2 rounded text-sm">Send Back (REDO)</button>
                  <button onClick={() => handleStatusUpdate('IN_PROGRESS')} className="bg-yellow-500 text-white p-2 rounded text-sm">Reopen Task</button>
                </div>
              </div>
            </div>
          )}

          {/* REGIONAL MANAGER ACTIONS */}
          {user?.role === 'Regional Manager' && (
            <div className="bg-white p-6 rounded-xl border shadow-sm space-y-4">
              <h2 className="font-bold text-lg border-b pb-2 text-gray-800">Regional Manager Actions</h2>
              {task.status !== 'COMPLETED' && task.status !== 'CLOSED' && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 space-y-3">
                  <h3 className="font-semibold text-sm">Assign to Team Leader</h3>
                  <select className="w-full border p-2 rounded" value={assigneeId} onChange={e => setAssigneeId(e.target.value)}>
                    <option value="">-- Select Team Leader --</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                  </select>
                  <textarea placeholder="Assignment Comments..." className="w-full border p-2 rounded h-16" value={comments} onChange={e => setComments(e.target.value)} />
                  <input type="file" onChange={e => setMedia(e.target.files[0])} className="w-full border p-2 rounded bg-white text-sm" />
                  <button onClick={handleAssign} className="w-full bg-blue-600 text-white p-2 rounded font-medium hover:bg-blue-700">Assign to Team Leader</button>
                </div>
              )}
              <div className="bg-gray-50 p-4 rounded-lg border space-y-3">
                <h3 className="font-semibold text-sm">Update / Review</h3>
                <textarea placeholder="Comments..." className="w-full border p-2 rounded h-16" value={comments} onChange={e => setComments(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => handleStatusUpdate('IN_PROGRESS')} className="bg-yellow-500 text-white p-2 rounded text-sm">Update Progress</button>
                  <button onClick={() => handleStatusUpdate('COMPLETED')} className="bg-green-600 text-white p-2 rounded text-sm">Mark Completed</button>
                  <button onClick={() => handleStatusUpdate('CLOSED')} className="bg-black text-white p-2 rounded text-sm">Close Task</button>
                  <button onClick={() => handleStatusUpdate('REDO')} className="bg-red-600 text-white p-2 rounded text-sm">Redo Task</button>
                </div>
              </div>
            </div>
          )}

          {/* TEAM LEADER ACTIONS */}
          {user?.role === 'Team Leader' && (
            <div className="bg-white p-6 rounded-xl border shadow-sm space-y-4">
              <h2 className="font-bold text-lg border-b pb-2 text-gray-800">Team Leader Actions</h2>
              {task.status !== 'COMPLETED' && task.status !== 'CLOSED' && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 space-y-3">
                  <h3 className="font-semibold text-sm">Assign to Field Agent</h3>
                  <select className="w-full border p-2 rounded" value={assigneeId} onChange={e => setAssigneeId(e.target.value)}>
                    <option value="">-- Select Field Agent --</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                  </select>
                  <textarea placeholder="Assignment Comments..." className="w-full border p-2 rounded h-16" value={comments} onChange={e => setComments(e.target.value)} />
                  <input type="file" onChange={e => setMedia(e.target.files[0])} className="w-full border p-2 rounded bg-white text-sm" />
                  <button onClick={handleAssign} className="w-full bg-blue-600 text-white p-2 rounded font-medium hover:bg-blue-700">Assign to Field Agent</button>
                </div>
              )}
              <div className="bg-gray-50 p-4 rounded-lg border space-y-3">
                <h3 className="font-semibold text-sm">Monitor &amp; Update</h3>
                <textarea placeholder="Feedback..." className="w-full border p-2 rounded h-16" value={comments} onChange={e => setComments(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => handleStatusUpdate('IN_PROGRESS')} className="bg-yellow-500 text-white p-2 rounded text-sm">Mark In Progress</button>
                  <button onClick={() => handleStatusUpdate('REDO')} className="bg-red-600 text-white p-2 rounded text-sm col-span-2">Send Back (REDO)</button>
                </div>
              </div>
            </div>
          )}

          {/* ===== FIELD AGENT — VISIT SECTION ===== */}
          {isAgent && (
            <div className="bg-white p-6 rounded-xl border shadow-sm space-y-4">
              <h2 className="font-bold text-lg border-b pb-2 text-gray-800">Visit Management</h2>

              {visitMsg && (
                <p className={`text-sm p-3 rounded-lg border font-medium ${visitMsg.startsWith('✅') ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                  {visitMsg}
                </p>
              )}

              {/* Not yet started */}
              {!visit && task.status === 'ASSIGNED' && (
                <div className="bg-green-50 p-4 rounded-lg border border-green-200 space-y-3">
                  <h3 className="font-semibold text-gray-800 text-sm">Start Your Visit</h3>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">GPS Location (optional)</label>
                    <input
                      placeholder="e.g. 28.7041, 77.1025"
                      className="w-full border p-2 rounded bg-white text-sm"
                      value={gps}
                      onChange={e => setGps(e.target.value)}
                    />
                  </div>
                  <button
                    onClick={handleStartVisit}
                    disabled={visitLoading}
                    className="w-full bg-green-600 text-white p-2 rounded font-medium hover:bg-green-700 disabled:opacity-50"
                  >
                    {visitLoading ? 'Starting...' : '📍 Start Visit'}
                  </button>
                </div>
              )}

              {/* Visit started, not completed */}
              {visit && !visit.completed_at && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-gray-800 text-sm">Complete Your Visit</h3>
                    <span className="text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full">Visit In Progress</span>
                  </div>
                  {visit.gps_checkin && (
                    <p className="text-xs text-gray-500">📍 Check-in: {visit.gps_checkin}</p>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Visit Notes <span className="text-red-500">*</span></label>
                    <textarea
                      placeholder="Describe what happened during the visit, any issues encountered, customer feedback..."
                      className="w-full border p-2 rounded h-28 bg-white text-sm"
                      value={visitNotes}
                      onChange={e => setVisitNotes(e.target.value)}
                    />
                    <p className="text-xs text-gray-400 mt-1">💡 Notes are analyzed by AI to generate a risk flag and recommendations.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Visit Outcome</label>
                    <select className="w-full border p-2 rounded bg-white" value={outcome} onChange={e => setOutcome(e.target.value)}>
                      <option value="SUCCESS">✅ Success</option>
                      <option value="RESCHEDULED">🗓️ Rescheduled</option>
                      <option value="FAILED">❌ Failed</option>
                    </select>
                  </div>
                  <button
                    onClick={handleCompleteVisit}
                    disabled={visitLoading}
                    className="w-full bg-blue-600 text-white p-2 rounded font-medium hover:bg-blue-700 disabled:opacity-50"
                  >
                    {visitLoading ? 'Submitting...' : '✔ Complete Visit & Generate AI Analysis'}
                  </button>
                </div>
              )}

              {/* Visit completed */}
              {visit && visit.completed_at && (
                <div className="bg-gray-50 p-4 rounded-lg border space-y-2 text-sm">
                  <p className="font-semibold text-green-700">✅ Visit Completed</p>
                  <p><strong>Outcome:</strong> {visit.outcome}</p>
                  <p><strong>Completed:</strong> {new Date(visit.completed_at).toLocaleString()}</p>
                  {visit.notes && (
                    <div>
                      <p className="font-medium text-gray-700 mt-2">Your Notes:</p>
                      <p className="italic text-gray-600 border-l-2 border-gray-300 pl-2">{visit.notes}</p>
                    </div>
                  )}
                </div>
              )}

              {task.status !== 'ASSIGNED' && !visit && (
                <p className="text-gray-400 text-sm italic">Task must be in ASSIGNED status before you can start a visit.</p>
              )}
            </div>
          )}

          {isAuditor && (
            <p className="text-gray-500 italic p-4 bg-gray-50 border rounded-lg">Auditor Mode: Read-Only Access.</p>
          )}

          {/* ===== AI ANALYSIS PANEL — shown to ALL roles if visit is completed ===== */}
          {visit && visit.completed_at && visit.risk_flag && (
            <div className="bg-white p-6 rounded-xl border shadow-sm space-y-4">
              <h2 className="font-bold text-lg border-b pb-2 text-gray-800">🤖 AI Visit Analysis</h2>
              <p className="text-xs text-gray-400">Powered by the Field Intelligence Engine (mocked)</p>

              {/* Risk Badge */}
              <div className={`flex items-center gap-3 p-3 rounded-lg border font-semibold text-sm ${RISK_COLORS[visit.risk_flag] || 'bg-gray-50'}`}>
                <span className="text-xl">{RISK_ICONS[visit.risk_flag]}</span>
                <div>
                  <p className="font-bold">Risk Level: {visit.risk_flag}</p>
                  <p className="font-normal text-xs">Score: {visit.risk_score} / 10</p>
                </div>
              </div>

              {/* AI Summary */}
              {visit.ai_summary && (
                <div className="bg-gray-50 p-4 rounded-lg border">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">AI Summary</p>
                  <p className="text-sm text-gray-700">{visit.ai_summary}</p>
                </div>
              )}

              {/* Suggested Action */}
              {visit.suggested_action && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                  <p className="text-xs font-semibold text-blue-500 uppercase tracking-wide mb-1">Recommended Action</p>
                  <p className="text-sm text-blue-800 font-medium">→ {visit.suggested_action}</p>
                </div>
              )}

              <p className="text-xs text-gray-400 italic">
                Note: This analysis is generated by a deterministic rules-based engine and is designed to be replaced by a real LLM integration.
              </p>
            </div>
          )}
        </div>

        {/* ===== RIGHT COLUMN: Workflow Logs + Media ===== */}
        <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-col" style={{ minHeight: '500px' }}>
          <h2 className="font-bold text-lg mb-4 border-b pb-2 text-gray-800">Complete Workflow Logs</h2>
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {task.history.map(h => (
              <div key={h.id} className="text-sm p-3 bg-gray-50 rounded-lg border shadow-sm">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-blue-700">{h.actor_name} <span className="text-gray-500 font-normal text-xs">({h.actor_role})</span></span>
                  <span className="text-xs text-gray-400">{new Date(h.timestamp).toLocaleString()}</span>
                </div>
                <p className="text-gray-800 font-medium">{h.action}</p>
                {h.previous_status && h.new_status && (
                  <p className="text-xs font-mono bg-gray-200 inline-block px-1 rounded mt-1">{h.previous_status} → {h.new_status}</p>
                )}
                {h.comments && <p className="italic text-gray-600 mt-2 border-l-2 border-gray-300 pl-2">"{h.comments}"</p>}
              </div>
            ))}
            {task.history.length === 0 && <p className="text-gray-400 text-sm">No workflow logs yet.</p>}
          </div>

          {task.media.length > 0 && (
            <div className="mt-4 pt-4 border-t">
              <h2 className="font-bold text-sm mb-2 text-gray-800">Uploaded Media Assets</h2>
              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                {task.media.map(m => (
                  <a key={m.id} href={`http://localhost:8000${m.file}`} target="_blank" rel="noreferrer"
                    className="block p-2 border bg-gray-100 hover:bg-gray-200 text-xs text-center rounded truncate transition">
                    📎 {m.file.split('/').pop()}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
