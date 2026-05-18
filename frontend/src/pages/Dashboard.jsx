import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CheckCircle, Clock, AlertTriangle, Briefcase, List, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

const RISK_STYLE = {
  HIGH:   'bg-red-100 text-red-700 border border-red-200',
  MEDIUM: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
  LOW:    'bg-green-100 text-green-700 border border-green-200',
};

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await api.get('/reports/dashboard/');
        setData(res.data);
      } catch (err) { console.error('Failed to load dashboard data', err); }
    };
    fetchAnalytics();

    if (user?.role === 'Auditor') {
      api.get('/audit/logs/').then(res => setLogs(res.data.results ?? res.data)).catch(console.error);
    }
  }, [user]);

  if (!data) return <div className="p-8 text-gray-500">Loading Dashboard Analytics...</div>;

  // Roles that should see the HIGH risk panel
  const canSeeRisk = ['Admin', 'Regional Manager', 'Team Leader'].includes(user?.role);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Welcome, {user?.first_name || user?.username}</h1>
        <p className="text-gray-500 mt-1">
          {user?.role} {user?.region_name ? `| Region: ${user.region_name}` : ''}
        </p>
      </div>

      {/* ── Stat cards ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-500 font-medium">Total Tasks</h3>
            <List size={20} className="text-blue-500" />
          </div>
          <p className="text-3xl font-bold text-gray-800">{data.total_tasks}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-yellow-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-500 font-medium">Pending</h3>
            <Clock size={20} className="text-yellow-500" />
          </div>
          <p className="text-3xl font-bold text-gray-800">{data.pending_tasks}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-green-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-500 font-medium">Completed</h3>
            <CheckCircle size={20} className="text-green-500" />
          </div>
          <p className="text-3xl font-bold text-gray-800">{data.completed_tasks}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-red-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-500 font-medium">Redo Tasks</h3>
            <AlertTriangle size={20} className="text-red-500" />
          </div>
          <p className="text-3xl font-bold text-gray-800">{data.redo_tasks}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-gray-700">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-500 font-medium">Closed</h3>
            <Briefcase size={20} className="text-gray-700" />
          </div>
          <p className="text-3xl font-bold text-gray-800">{data.closed_tasks}</p>
        </div>
      </div>

      {/* ── HIGH Risk Visits Panel (TL / RM / Admin) ─────────────────── */}
      {canSeeRisk && data.high_risk_visits > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-red-200 mb-8 overflow-hidden">
          <div className="flex items-center justify-between p-4 bg-red-50 border-b border-red-200">
            <div className="flex items-center gap-2">
              <ShieldAlert size={20} className="text-red-600" />
              <h2 className="font-bold text-red-700 text-lg">
                AI Flagged — HIGH Risk Visits
              </h2>
              <span className="ml-2 bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-pulse">
                {data.high_risk_visits} ALERT{data.high_risk_visits > 1 ? 'S' : ''}
              </span>
            </div>
            <p className="text-xs text-red-500">Immediate action recommended</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 font-medium text-gray-600">Risk</th>
                  <th className="p-3 font-medium text-gray-600">Task</th>
                  <th className="p-3 font-medium text-gray-600">Region</th>
                  <th className="p-3 font-medium text-gray-600">Agent</th>
                  <th className="p-3 font-medium text-gray-600">AI Suggested Action</th>
                  <th className="p-3 font-medium text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(data.high_risk_visits_detail ?? []).map((v, i) => (
                  <tr key={i} className="hover:bg-red-50 transition-colors">
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${RISK_STYLE[v.risk_flag] ?? ''}`}>
                        {v.risk_flag} ({v.risk_score})
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-gray-800 max-w-[200px] truncate">
                      {v['task__title']}
                    </td>
                    <td className="p-3 text-gray-500">{v['task__region__name'] || '—'}</td>
                    <td className="p-3 text-gray-700">
                      {v['agent__first_name']} {v['agent__last_name']}
                      <span className="block text-xs text-gray-400">@{v['agent__username']}</span>
                    </td>
                    <td className="p-3 text-gray-600 max-w-[240px] text-xs italic">
                      {v.suggested_action || '—'}
                    </td>
                    <td className="p-3">
                      <Link
                        to={`/tasks/${v['task__id']}`}
                        className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700 transition"
                      >
                        View Task →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── "No high risk" green banner when all clear ───────────────── */}
      {canSeeRisk && data.high_risk_visits === 0 && (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-4 mb-8">
          <CheckCircle size={20} className="text-green-600" />
          <p className="text-green-700 font-medium text-sm">
            All clear — no HIGH risk visits in your scope.
          </p>
        </div>
      )}

      {/* ── Region distribution (Admin / Auditor) ───────────────────── */}
      {(user?.role === 'Admin' || user?.role === 'Auditor') && data.region_analytics && (
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Task Distribution by Region</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {data.region_analytics.map((reg, idx) => (
              <div key={idx} className="bg-gray-50 p-4 rounded-lg border text-center">
                <p className="text-gray-500 font-medium mb-1">{reg.region__name || 'Unassigned'}</p>
                <p className="text-2xl font-bold text-blue-600">{reg.total}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Auditor workflow logs ────────────────────────────────────── */}
      {user?.role === 'Auditor' && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Complete Region Workflow Logs</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 font-medium text-gray-600">Timestamp</th>
                  <th className="p-3 font-medium text-gray-600">Actor</th>
                  <th className="p-3 font-medium text-gray-600">Action</th>
                  <th className="p-3 font-medium text-gray-600">Status Change</th>
                  <th className="p-3 font-medium text-gray-600">Comments</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {logs.map(log => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="p-3 text-gray-500">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="p-3 font-semibold text-gray-800">{log.actor_name}</td>
                    <td className="p-3 font-semibold text-blue-700">{log.action}</td>
                    <td className="p-3 text-xs font-mono">
                      {log.previous_status && log.updated_status ? (
                        <span className="bg-gray-200 p-1 rounded">{log.previous_status} &rarr; {log.updated_status}</span>
                      ) : log.updated_status ? (
                        <span className="bg-green-100 p-1 rounded text-green-800">Set to {log.updated_status}</span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="p-3 text-gray-600">{log.comments || '-'}</td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr><td colSpan="5" className="p-8 text-center text-gray-500">No logs found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
