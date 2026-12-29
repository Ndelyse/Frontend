import { useEffect, useState } from 'react';
import PageShell from '../components/PageShell';
import Icon from '../lib/Icon';
import { Link, useNavigate } from '../lib/router';
import { useAuth, useRequireAuth } from '../lib/auth';
import usePageMeta from '../lib/usePageMeta';
import UserAvatar from '../components/UserAvatar';
import { get, post } from '../lib/api';

export default function Profile() {
  usePageMeta('My Profile — CineNova');
  const user = useRequireAuth();
  const auth = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', current_password: '', new_password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('account');
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => { if (user) setForm((f) => ({ ...f, name: user.name || '', email: user.email || '' })); }, [user && user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (activeTab !== 'messages') return;
    setMessagesLoading(true);
    auth.markMessagesRead()
      .then(() => get('/api/messages'))
      .then((response) => setMessages(response.data?.messages || []))
      .catch((requestError) => setError(requestError.message || 'Could not load your messages.'))
      .finally(() => setMessagesLoading(false));
  }, [activeTab, auth.markMessagesRead]);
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
  const sendReply = async (event) => {
    event.preventDefault();
    if (!reply.trim() || sendingReply) return;
    setSendingReply(true); setError(''); setSuccess('');
    try {
      const response = await post('/api/messages', { message: reply.trim() });
      setMessages((current) => [...current, response.data.message]);
      setReply('');
      setSuccess(response.message || 'Your reply was sent.');
    } catch (requestError) {
      setError(requestError.message || 'Could not send your reply.');
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <PageShell bodyClass="" background={false} activePage="" mediaType={null} mainClass="max-w-2xl mx-auto px-4 sm:px-6 py-24 lg:py-16">
      {!user ? <div id="profile-loading" className="text-center text-gray-500 py-16">Loading your profile…</div> : (
        <div id="profile-content">
          <div className="flex items-center gap-4 mb-8">
            <UserAvatar id="profile-avatar" user={user} size={64} className="text-2xl" />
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
          <nav className="profile-tabs" role="tablist" aria-label="Profile sections">
            <button type="button" role="tab" aria-selected={activeTab === 'account'} className={activeTab === 'account' ? 'is-active' : ''} onClick={() => { setError(''); setSuccess(''); setActiveTab('account'); }}>Account Details</button>
            <button type="button" role="tab" aria-selected={activeTab === 'messages'} className={activeTab === 'messages' ? 'is-active' : ''} onClick={() => { setError(''); setSuccess(''); setActiveTab('messages'); }}>Messages</button>
          </nav>
          {activeTab === 'account' ? (
            <div className="glass-panel rounded-2xl p-6 border border-white/10" role="tabpanel">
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
          ) : (
            <section className="glass-panel profile-messages rounded-2xl p-6 border border-white/10" role="tabpanel" aria-label="Messages">
              <h2 className="text-lg font-bold text-white mb-4">Messages from CineNova</h2>
              <div className="profile-message-thread" aria-live="polite">
                {messagesLoading ? <p className="text-sm text-gray-400">Loading messages…</p>
                  : (messages.length ? messages.map((item) => <article className={'profile-message' + (item.sender === 'user' ? ' is-reply' : '')} key={item.id}>
                    <div className="flex items-center justify-between gap-3"><strong>{item.sender === 'admin' ? 'CineNova Admin' : 'You'}</strong><time>{new Date(item.timestamp).toLocaleString()}</time></div>
                    <p>{item.message}</p>
                  </article>) : <p className="text-sm text-gray-400">You have no messages yet.</p>)}
              </div>
              <form className="profile-reply-form" onSubmit={sendReply}>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5" htmlFor="profile-message-reply">Reply to the admin</label>
                <textarea id="profile-message-reply" className="auth-input" rows={3} maxLength={1000} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write your reply…" required />
                <button type="submit" className="auth-submit-btn !w-auto px-6" disabled={sendingReply || !reply.trim()}>{sendingReply ? 'Sending…' : 'Send reply'}</button>
              </form>
            </section>
          )}
          <a href="#" data-action="logout" onClick={logout} className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-red-400 hover:text-red-300 transition-colors py-3"><span><Icon name="logout" className="w-4 h-4" /></span> Log Out</a>
        </div>
      )}
    </PageShell>
  );
}
