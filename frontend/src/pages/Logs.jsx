import { useState, useEffect } from 'react';
import api from '../services/api';

export default function Logs() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await api.get('/audit/logs/');
        setLogs(res.data.results ?? res.data);
      } catch (err) { console.error(err); }
    };
    fetchLogs();
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6 text-gray-800">Complete Workflow Logs</h1>
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="p-4 font-medium text-gray-600">Timestamp</th>
              <th className="p-4 font-medium text-gray-600">Actor</th>
              <th className="p-4 font-medium text-gray-600">Action</th>
              <th className="p-4 font-medium text-gray-600">Status Change</th>
              <th className="p-4 font-medium text-gray-600">Comments</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {logs.map(log => (
              <tr key={log.id} className="hover:bg-gray-50">
                <td className="p-4 text-gray-500">{new Date(log.timestamp).toLocaleString()}</td>
                <td className="p-4 font-semibold text-gray-800">{log.actor_name}</td>
                <td className="p-4 font-semibold text-blue-700">{log.action}</td>
                <td className="p-4 text-xs font-mono">
                  {log.previous_status && log.updated_status ? (
                    <span className="bg-gray-200 p-1 rounded">{log.previous_status} &rarr; {log.updated_status}</span>
                  ) : log.updated_status ? (
                    <span className="bg-green-100 p-1 rounded text-green-800">Set to {log.updated_status}</span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="p-4 text-gray-600">{log.comments || '-'}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr><td colSpan="5" className="p-8 text-center text-gray-500">No logs found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
