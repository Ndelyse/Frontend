import { useEffect, useState } from 'react';
import PageShell from '../components/PageShell';
import Icon from '../lib/Icon';
import { Link, useNavigate } from '../lib/router';
import { useAuth, useRequireAuth } from '../lib/auth';
import usePageMeta from '../lib/usePageMeta';

export default function Profile() {
  usePageMeta('My Profile — CineNova');
  const user = useRequireAuth();
  const auth = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', current_password: '', new_password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { if (user) setForm((f) => ({ ...f, name: user.name || '', email: user.email || '' })); }, [user && user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault(); setError(''); setSuccess('');
    try {
      const res = await auth.updateProfile(form);
      setSuccess(res.message || 'Your profile was updated.');
      setForm((f) => ({ ...f, current_password: '', new_password: '' }));
    } catch (err) { setError(err.message || 'Something went wrong.'); }
  };
  const logout = async (e) => { e.preventDefault(); await auth.logout(); navigate('/'); };

  return (
    <PageShell bodyClass="" background={false} activePage="" mediaType={null} mainClass="max-w-2xl mx-auto px-4 sm:px-6 py-24 lg:py-16">
      {!user ? <div id="profile-loading" className="text-center text-gray-500 py-16">Loading your profile…</div> : (
        <div id="profile-content">
          <div className="flex items-center gap-4 mb-8">
            <div id="profile-avatar" className="w-16 h-16 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 flex items-center justify-center text-2xl font-extrabold text-white uppercase flex-shrink-0">{user.username.charAt(0).toUpperCase()}</div>
            <div className="min-w-0">
              <h1 id="profile-username" className="text-2xl font-extrabold text-white truncate">{user.username}</h1>
              <p className="text-sm text-gray-400" id="profile-meta">{(user.plan || 'Free') + ' plan' + (user.role === 'admin' ? ' · Administrator' : '') + ' · Joined ' + (user.joined || '—')}</p>
            </div>
          </div>
          {user.role === 'admin' && (
            <Link href="admin/dashboard.html" id="profile-admin-link" className="flex glass-panel rounded-xl p-4 mb-6 items-center justify-between hover:border-orange-500/40 border border-white/10 transition-colors">
              <span className="text-sm font-semibold text-white flex items-center gap-2.5"><Icon name="cog" className="w-[1.125rem] h-[1.125rem] text-orange-400" /> Open Admin Panel</span>
              <span><Icon name="chevron" className="w-4 h-4 text-gray-500" /></span>
            </Link>
          )}
          {error && <div role="alert" id="profile-error" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 mb-5">{error}</div>}
          {success && <div role="status" id="profile-success" className="rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-200 mb-5">{success}</div>}
          <div className="glass-panel rounded-2xl p-6 border border-white/10">
            <h2 className="text-lg font-bold text-white mb-4">Account Details</h2>
            <form id="profile-form" className="space-y-4" onSubmit={save}>
              <div><label className="block text-xs font-semibold text-gray-300 mb-1.5">Username</label><input type="text" id="profile-username-field" disabled value={user.username} readOnly className="auth-input opacity-60" /></div>
              <div><label className="block text-xs font-semibold text-gray-300 mb-1.5">Display name</label><input type="text" name="name" id="profile-name-field" className="auth-input" value={form.name} onChange={set('name')} /></div>
              <div><label className="block text-xs font-semibold text-gray-300 mb-1.5">Email</label><input type="email" name="email" id="profile-email-field" required className="auth-input" value={form.email} onChange={set('email')} /></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                <div><label className="block text-xs font-semibold text-gray-300 mb-1.5">Current password</label><input type="password" name="current_password" className="auth-input" placeholder="Required to set new password" autoComplete="current-password" value={form.current_password} onChange={set('current_password')} /></div>
                <div><label className="block text-xs font-semibold text-gray-300 mb-1.5">New password</label><input type="password" name="new_password" className="auth-input" placeholder="Leave blank to keep current" autoComplete="new-password" value={form.new_password} onChange={set('new_password')} /></div>
              </div>
              <button type="submit" className="auth-submit-btn !w-auto px-6">Save Changes</button>
            </form>
          </div>
          <a href="#" data-action="logout" onClick={logout} className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-red-400 hover:text-red-300 transition-colors py-3"><span><Icon name="logout" className="w-4 h-4" /></span> Log Out</a>
        </div>
      )}
    </PageShell>
  );
}
