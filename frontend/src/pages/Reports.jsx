import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

function Section({ title, children }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border mb-6">
      <div className="p-4 border-b bg-gray-50 rounded-t-xl">
        <h2 className="font-bold text-gray-800 text-base">{title}</h2>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

export default function Reports() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const res = await api.get('/reports/sql-reports/');
        setData(res.data);
      } catch (err) {
        setError('Failed to load reports. You may not have access.');
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, []);

  if (loading) return <div className="p-8 text-gray-500">Loading Analytics Reports...</div>;
  if (error) return <div className="p-8 text-red-600 bg-red-50 rounded-xl border">{error}</div>;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Analytics & SQL Reports</h1>
        <p className="text-gray-500 text-sm mt-1">Scoped to your access level · {user?.role}</p>
      </div>

      {/* Report 1: Pending Tasks by Region */}
      <Section title="📍 Pending Tasks by Region">
        {data.pending_tasks_by_region.length === 0 ? (
          <p className="text-gray-400 text-sm">No pending tasks found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 font-medium text-gray-600">Region</th>
                  <th className="p-3 font-medium text-gray-600">Pending Count</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.pending_tasks_by_region.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="p-3 font-semibold text-gray-800">{row.region__name || 'Unassigned'}</td>
                    <td className="p-3">
                      <span className="bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full text-xs font-bold">
                        {row.pending_count}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* Report 2: Avg Completion Time per Field Agent */}
      <Section title="⏱️ Average Visit Completion Time per Field Agent">
        {data.avg_completion_time_per_agent.length === 0 ? (
          <p className="text-gray-400 text-sm">No completed visits with timing data yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 font-medium text-gray-600">Agent</th>
                  <th className="p-3 font-medium text-gray-600">Full Name</th>
                  <th className="p-3 font-medium text-gray-600">Avg Completion Time</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.avg_completion_time_per_agent.map((row, i) => {
                  const secs = row.avg_completion_seconds;
                  const display = secs == null
                    ? '—'
                    : secs < 60
                    ? `${secs}s`
                    : secs < 3600
                    ? `${Math.round(secs / 60)}m`
                    : `${(secs / 3600).toFixed(1)}h`;
                  return (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="p-3 font-semibold text-gray-800">{row.agent}</td>
                      <td className="p-3 text-gray-600">{row.full_name || '—'}</td>
                      <td className="p-3">
                        <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full text-xs font-bold">
                          {display}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* Report 3: Task Status Distribution by Regional Manager */}
      <Section title="📊 Task Status Distribution by Regional Manager">
        {data.task_status_by_regional_manager.length === 0 ? (
          <p className="text-gray-400 text-sm">No assigned tasks found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="p-3 font-medium text-gray-600">Regional Manager</th>
                  <th className="p-3 font-medium text-gray-600">Status</th>
                  <th className="p-3 font-medium text-gray-600">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.task_status_by_regional_manager.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="p-3 font-semibold text-gray-800">{row.rm_assigned__username}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        row.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                        row.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                        row.status === 'REDO' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-700'
                      }`}>{row.status}</span>
                    </td>
                    <td className="p-3 font-bold text-gray-700">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>


      {/* Report 4: AI Risk Distribution by Region */}
      <Section title="🤖 AI Risk Distribution by Region (AI Analytics)">
        {(!data.ai_risk_distribution_by_region || data.ai_risk_distribution_by_region.length === 0) ? (
          <p className="text-gray-400 text-sm">No AI-analysed visits found yet.</p>
        ) : (() => {
          const byRegion = {};
          data.ai_risk_distribution_by_region.forEach(row => {
            const reg = row['task__region__name'] || 'Unassigned';
            if (!byRegion[reg]) byRegion[reg] = { LOW: 0, MEDIUM: 0, HIGH: 0 };
            byRegion[reg][row.risk_flag] = row.count;
          });
          return (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="p-3 font-medium text-gray-600">Region</th>
                    <th className="p-3 font-medium text-green-700">LOW ✅</th>
                    <th className="p-3 font-medium text-yellow-700">MEDIUM ⚠️</th>
                    <th className="p-3 font-medium text-red-700">HIGH 🔴</th>
                    <th className="p-3 font-medium text-gray-600">Risk Bar</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {Object.entries(byRegion).map(([reg, counts], i) => {
                    const total = (counts.LOW || 0) + (counts.MEDIUM || 0) + (counts.HIGH || 0);
                    return (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="p-3 font-semibold text-gray-800">{reg}</td>
                        <td className="p-3">
                          <span className="bg-green-100 text-green-800 px-2 py-0.5 rounded-full text-xs font-bold">
                            {counts.LOW || 0}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full text-xs font-bold">
                            {counts.MEDIUM || 0}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded-full text-xs font-bold">
                            {counts.HIGH || 0}
                          </span>
                        </td>
                        <td className="p-3 w-48">
                          <div className="flex h-3 rounded-full overflow-hidden bg-gray-100">
                            {counts.LOW > 0 && <div className="bg-green-400" style={{ width: `${(counts.LOW / total) * 100}%` }} />}
                            {counts.MEDIUM > 0 && <div className="bg-yellow-400" style={{ width: `${(counts.MEDIUM / total) * 100}%` }} />}
                            {counts.HIGH > 0 && <div className="bg-red-500" style={{ width: `${(counts.HIGH / total) * 100}%` }} />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="text-xs text-gray-400 mt-2 pl-1">
                Bar: GREEN = LOW risk · YELLOW = MEDIUM · RED = HIGH (AI-flagged visits per region)
              </p>
            </div>
          );
        })()}
      </Section>

      {/* Bonus: Visits completed last 7 days */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-6 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-blue-600 uppercase tracking-wide">Visits Completed</p>
          <p className="text-xs text-gray-500 mt-0.5">Last 7 days (your scope)</p>
        </div>
        <p className="text-4xl font-bold text-blue-700">{data.visits_completed_last_7_days}</p>
      </div>
    </div>
  );
}
