import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

export default function Register() {
  const [formData, setFormData] = useState({
    first_name: '', last_name: '', username: '', email: '', password: '', role: '', region: '', phone: ''
  });
  const [roles, setRoles] = useState([]);
  const [regions, setRegions] = useState([]);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Derive selected role name to conditionally show region
  const selectedRole = roles.find(r => String(r.id) === String(formData.role));
  const isAdmin = selectedRole?.name === 'Admin';

  useEffect(() => {
    api.get('/accounts/roles/').then(res => setRoles(res.data.results ?? res.data));
    api.get('/accounts/regions/').then(res => setRegions(res.data.results ?? res.data));
  }, []);

  // Clear region when Admin is selected
  useEffect(() => {
    if (isAdmin) {
      setFormData(prev => ({ ...prev, region: '' }));
    }
  }, [isAdmin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...formData };
      if (isAdmin) delete payload.region; // don't send region for Admin
      await api.post('/accounts/auth/register/', payload);
      alert('Registration successful! Please log in.');
      navigate('/login');
    } catch (err) {
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        const msgs = Object.entries(data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n');
        setError(msgs);
      } else {
        setError('Registration failed. Please check your inputs.');
      }
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">
        <h2 className="text-2xl font-bold text-center text-blue-600 mb-6">Create Account</h2>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm whitespace-pre-line">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <input required placeholder="First Name" className="border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
              onChange={e => setFormData({ ...formData, first_name: e.target.value })} />
            <input required placeholder="Last Name" className="border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
              onChange={e => setFormData({ ...formData, last_name: e.target.value })} />
          </div>

          <input required placeholder="Username" className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
            onChange={e => setFormData({ ...formData, username: e.target.value })} />
          <input required type="email" placeholder="Email" className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
            onChange={e => setFormData({ ...formData, email: e.target.value })} />
          <input required type="password" placeholder="Password" className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
            onChange={e => setFormData({ ...formData, password: e.target.value })} />

          {/* Role selector */}
          <select required className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none bg-white"
            value={formData.role}
            onChange={e => setFormData({ ...formData, role: e.target.value })}>
            <option value="">Select Role</option>
            {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>

          {/* Region — hidden when Admin is selected */}
          {!isAdmin && (
            <div>
              <select
                required={!isAdmin}
                className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                value={formData.region}
                onChange={e => setFormData({ ...formData, region: e.target.value })}>
                <option value="">Select Region / Zone</option>
                {regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <p className="text-xs text-gray-400 mt-1">Region is required for all non-Admin roles.</p>
            </div>
          )}

          {isAdmin && (
            <p className="text-xs text-blue-500 bg-blue-50 p-2 rounded border border-blue-100">
              ℹ️ Admin accounts have global access — no region assignment needed.
            </p>
          )}

          <input placeholder="Phone (Optional)" className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
            onChange={e => setFormData({ ...formData, phone: e.target.value })} />

          <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition font-medium">
            Register
          </button>
        </form>

        <p className="text-center mt-4 text-sm text-gray-600">
          Already have an account?{' '}
          <Link to="/login" className="text-blue-600 hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
