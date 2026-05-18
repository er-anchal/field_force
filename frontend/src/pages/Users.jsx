import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Users() {
  const { user } = useAuth();
  const [groupedUsers, setGroupedUsers] = useState({});
  const [roles, setRoles] = useState([]);
  const [regions, setRegions] = useState([]);
  const [editUser, setEditUser] = useState(null);

  const fetchUsers = async () => {
    if (user?.role === 'Admin') {
      const res = await api.get('/accounts/users/grouped/');
      setGroupedUsers(res.data);
    }
  };

  useEffect(() => {
    fetchUsers();
    if (user?.role === 'Admin') {
      api.get('/accounts/roles/').then(res => setRoles(res.data.results ?? res.data));
      api.get('/accounts/regions/').then(res => setRegions(res.data.results ?? res.data));
    }
  }, [user]);

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/accounts/users/${editUser.id}/`, {
        role: editUser.role,
        region: editUser.region,
        is_active: editUser.is_active
      });
      setEditUser(null);
      fetchUsers(); // Automatically re-bifurcates
    } catch (err) { alert('Failed to update user'); }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Are you sure you want to delete this user?")) return;
    try {
      await api.delete(`/accounts/users/${userId}/`);
      fetchUsers();
    } catch (err) { alert('Failed to delete user'); }
  };

  if (user?.role !== 'Admin') return <div>Only Admin can view and manage users globally.</div>;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6 text-gray-800">Global User Management</h1>

      {editUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl shadow-lg w-96">
            <h2 className="text-xl font-bold mb-4">Edit {editUser.username}</h2>
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Role</label>
                <select className="w-full border p-2 rounded" value={editUser.role || ''} onChange={e => setEditUser({...editUser, role: e.target.value})}>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Region/Zone</label>
                <select className="w-full border p-2 rounded" value={editUser.region || ''} onChange={e => setEditUser({...editUser, region: e.target.value})}>
                  {regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select className="w-full border p-2 rounded" value={editUser.is_active} onChange={e => setEditUser({...editUser, is_active: e.target.value === 'true'})}>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button type="button" onClick={() => setEditUser(null)} className="px-4 py-2 text-gray-600 bg-gray-100 rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {Object.entries(groupedUsers).map(([regionName, rolesData]) => (
        <div key={regionName} className="mb-8 border rounded-xl p-4 bg-white shadow-sm">
          <h2 className="text-xl font-bold text-blue-800 mb-4 border-b pb-2">{regionName} Region</h2>
          {Object.entries(rolesData).map(([roleName, usersList]) => (
            <div key={roleName} className="mb-4 ml-4">
              <h3 className="font-semibold text-gray-700 mb-2">{roleName}s</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {usersList.length === 0 ? <p className="text-sm text-gray-400">No {roleName}s in {regionName}</p> : 
                  usersList.map(u => (
                    <div key={u.id} className="p-4 border rounded-lg flex justify-between items-center bg-gray-50 shadow-sm">
                      <div>
                        <p className="font-bold text-gray-800">{u.username} <span className="text-xs font-normal text-gray-500">({u.email})</span></p>
                        <p className="text-xs mt-1">
                          <span className={`px-2 py-0.5 rounded-full text-white ${u.is_active ? 'bg-green-500' : 'bg-red-500'}`}>
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setEditUser(u)} className="text-sm px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200">Edit</button>
                        <button onClick={() => handleDeleteUser(u.id)} className="text-sm px-3 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200">Delete</button>
                      </div>
                    </div>
                  ))
                }
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
