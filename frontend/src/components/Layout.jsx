import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutDashboard, CheckSquare, FileText, LogOut, Users, BarChart2 } from 'lucide-react';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  
  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="w-64 bg-white border-r shadow-sm">
        <div className="p-4 border-b">
          <h2 className="text-xl font-bold text-blue-600">FieldForce</h2>
          <p className="text-xs text-gray-500 mt-1">{user?.role} - {user?.username}</p>
        </div>
        <nav className="p-4 space-y-2">
          <Link to="/" className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-100 text-gray-700">
            <LayoutDashboard size={20} />
            <span>Dashboard</span>
          </Link>
          {user?.role === 'Admin' && (
            <Link to="/users" className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-100 text-gray-700">
              <Users size={20} />
              <span>User Management</span>
            </Link>
          )}
          <Link to="/tasks" className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-100 text-gray-700">
            <CheckSquare size={20} />
            <span>Tasks</span>
          </Link>
          <Link to="/logs" className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-100 text-gray-700">
            <FileText size={20} />
            <span>Activity Logs</span>
          </Link>
          {(user?.role === 'Admin' || user?.role === 'Auditor') && (
            <Link to="/reports" className="flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-100 text-gray-700">
              <BarChart2 size={20} />
              <span>Reports</span>
            </Link>
          )}
        </nav>
        <div className="absolute bottom-0 w-64 p-4 border-t">
          <button onClick={logout} className="flex items-center space-x-3 p-2 w-full rounded-lg hover:bg-red-50 text-red-600">
            <LogOut size={20} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
      <main className="flex-1 p-8 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
