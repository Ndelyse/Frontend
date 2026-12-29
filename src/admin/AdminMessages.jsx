import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout, { useFlash } from './AdminLayout';
import Icon from '../lib/Icon';
import { get, post } from '../lib/api';

function AdminMessagesInner() {
  const flash = useFlash();
  const [threads, setThreads] = useState([]);
  const [comments, setComments] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [privateDraft, setPrivateDraft] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await get('/api/admin/messages');
      setThreads(response.data?.threads || []);
      setComments(response.data?.comments || []);
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Could not load the admin inbox.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        await post('/api/admin/messages', { action: 'mark-read' });
        if (active) await load();
      } catch (requestError) {
        if (active) setError(requestError.message || 'Could not open the admin inbox.');
      }
    };
    initialize();
    const timer = window.setInterval(() => { if (active) load(); }, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [load]);

  const selectedThread = useMemo(
    () => threads.find((thread) => thread.user.id === selectedUserId) || threads[0] || null,
    [threads, selectedUserId],
  );
  useEffect(() => {
    if (selectedThread && selectedThread.user.id !== selectedUserId) setSelectedUserId(selectedThread.user.id);
  }, [selectedThread, selectedUserId]);

  const sendPrivateReply = async (event) => {
    event.preventDefault();
    if (!selectedThread || !privateDraft.trim() || busy) return;
    setBusy(true);
    try {
      await post('/api/admin/messages', {
        action: 'private-reply', user_id: selectedThread.user.id, message: privateDraft.trim(),
      });
      setPrivateDraft('');
      await load();
      flash('success', 'Private reply sent.');
    } catch (requestError) {
      flash('error', requestError.message || 'Could not send the private reply.');
    } finally {
      setBusy(false);
    }
  };

  const setCommentDraft = (id, fields) => setCommentDrafts((current) => ({
    ...current, [id]: { mode: 'public', text: '', ...current[id], ...fields },
  }));
  const sendCommentReply = async (event, comment) => {
    event.preventDefault();
    const draft = commentDrafts[comment.id] || { mode: 'public', text: '' };
    if (!draft.text.trim() || busy) return;
    setBusy(true);
    try {
      if (draft.mode === 'private') {
        await post('/api/admin/messages', {
          action: 'private-reply', user_id: comment.user_id, message: draft.text.trim(),
        });
        flash('success', 'Private reply sent to the commenter.');
      } else {
        await post('/api/admin/messages', {
          action: 'public-reply', parent_id: comment.id, message: draft.text.trim(),
        });
        flash('success', 'Public comment reply posted.');
      }
      setCommentDraft(comment.id, { text: '' });
      await load();
    } catch (requestError) {
      flash('error', requestError.message || 'Could not reply to this comment.');
    } finally {
      setBusy(false);
    }
  };

  const deleteItem = async () => {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      await post('/api/admin/messages', {
        action: 'delete', item_type: deleteTarget.type, id: deleteTarget.item.id,
      });
      setDeleteTarget(null);
      await load();
      flash('success', 'Item permanently deleted.');
    } catch (requestError) {
      flash('error', requestError.message || 'Could not delete this item.');
    } finally {
      setBusy(false);
    }
  };

  const unreadTotal = threads.reduce((total, thread) => total + thread.messages.filter((message) => message.unread).length, 0)
    + comments.reduce((total, comment) => total + (comment.unread ? 1 : 0), 0);

  return (
    <>
      {error && <div className="admin-flash admin-flash--error" role="alert">{error}</div>}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div><p className="admin-stat-value">{threads.length}</p><p className="admin-stat-label">Private conversations</p></div>
          <div className="admin-stat-icon"><Icon name="comment" className="w-5 h-5" /></div>
        </div>
        <div className="admin-stat-card">
          <div><p className="admin-stat-value">{comments.length}</p><p className="admin-stat-label">Public comment threads</p></div>
          <div className="admin-stat-icon"><Icon name="comment" className="w-5 h-5" /></div>
        </div>
        <div className="admin-stat-card">
          <div><p className="admin-stat-value">{unreadTotal}</p><p className="admin-stat-label">Unread incoming items</p></div>
          <div className="admin-stat-icon"><Icon name="bell" className="w-5 h-5" /></div>
        </div>
      </div>

      <div className="admin-inbox-grid">
        <section className="admin-panel">
          <div className="admin-panel-head"><span className="admin-panel-title">Private messages</span></div>
          <div className="admin-inbox-threads">
            {!threads.length ? <p className="admin-inbox-empty">No private conversations yet.</p> : threads.map((thread) => {
              const latest = thread.messages[0];
              return (
                <button key={thread.user.id} type="button"
                  className={`admin-inbox-thread${selectedThread?.user.id === thread.user.id ? ' is-active' : ''}`}
                  onClick={() => { setSelectedUserId(thread.user.id); setPrivateDraft(''); }}>
                  <span className="admin-inbox-thread__avatar">{String(thread.user.name || thread.user.username).slice(0, 1).toUpperCase()}</span>
                  <span className="admin-inbox-thread__copy"><strong>{thread.user.name || thread.user.username}</strong><small>{latest?.message || ''}</small></span>
                  {thread.messages.some((message) => message.unread) && <span className="admin-inbox-unread-dot" aria-label="Unread messages" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="admin-panel admin-inbox-conversation">
          <div className="admin-panel-head"><span className="admin-panel-title">{selectedThread ? selectedThread.user.name || selectedThread.user.username : 'Conversation'}</span></div>
          {selectedThread ? (
            <>
              <div className="admin-inbox-message-list">
                {[...selectedThread.messages].reverse().map((message) => (
                  <article key={message.id} className={`admin-inbox-message${message.sender === 'admin' ? ' is-admin' : ''}`}>
                    <div className="admin-inbox-message__meta">
                      <strong>{message.sender === 'user' ? selectedThread.user.username : 'You'}</strong>
                      <time>{new Date(message.timestamp).toLocaleString()}</time>
                      <button type="button" className="admin-icon-button is-danger" aria-label="Delete message"
                        onClick={() => setDeleteTarget({ type: 'message', item: message })}><Icon name="trash" className="w-4 h-4" /></button>
                    </div>
                    <p>{message.message}</p>
                  </article>
                ))}
              </div>
              <form className="admin-inbox-reply" onSubmit={sendPrivateReply}>
                <label htmlFor="private-message-reply">Private reply</label>
                <textarea id="private-message-reply" rows="3" maxLength="1000" required value={privateDraft}
                  onChange={(event) => setPrivateDraft(event.target.value)} placeholder="Write a reply..." />
                <div><small>{privateDraft.length}/1000</small><button className="admin-btn admin-btn-primary" type="submit" disabled={busy || !privateDraft.trim()}>Send reply</button></div>
              </form>
            </>
          ) : <p className="admin-inbox-empty">Select a conversation to view and reply.</p>}
        </section>
      </div>

      <section className="admin-panel admin-inbox-comments">
        <div className="admin-panel-head"><span className="admin-panel-title">Public comments</span></div>
        <div className="admin-inbox-comment-list">
          {!comments.length ? <p className="admin-inbox-empty">No public comments yet.</p> : comments.map((comment) => {
            const draft = commentDrafts[comment.id] || { mode: 'public', text: '' };
            return (
              <article key={comment.client_id} className="admin-inbox-comment">
                <div className="admin-inbox-comment__meta">
                  <div><strong>{comment.name}</strong><small>{comment.media_type.toUpperCase()} · {comment.item_id} · {new Date(comment.timestamp).toLocaleString()}</small></div>
                  <button type="button" className="admin-icon-button is-danger" aria-label="Delete comment and replies"
                    onClick={() => setDeleteTarget({ type: 'comment', item: comment })}><Icon name="trash" className="w-4 h-4" /></button>
                </div>
                <p className="admin-inbox-comment__body">{comment.message}</p>
                {comment.replies.map((reply) => (
                  <div className="admin-inbox-public-reply" key={reply.client_id}>
                    <div><strong>{reply.name}</strong><time>{new Date(reply.timestamp).toLocaleString()}</time>
                      <button type="button" className="admin-icon-button is-danger" aria-label="Delete public reply"
                        onClick={() => setDeleteTarget({ type: 'comment', item: reply })}><Icon name="trash" className="w-4 h-4" /></button></div>
                    <p>{reply.message}</p>
                  </div>
                ))}
                <form className="admin-inbox-reply admin-inbox-comment-reply" onSubmit={(event) => sendCommentReply(event, comment)}>
                  <div className="admin-inbox-reply__modes">
                    <button type="button" className={draft.mode === 'public' ? 'is-active' : ''} onClick={() => setCommentDraft(comment.id, { mode: 'public' })}>Public threaded reply</button>
                    {comment.user_id && <button type="button" className={draft.mode === 'private' ? 'is-active' : ''} onClick={() => setCommentDraft(comment.id, { mode: 'private' })}>Private message</button>}
                  </div>
                  <textarea rows="2" maxLength={draft.mode === 'public' ? 600 : 1000} required value={draft.text}
                    onChange={(event) => setCommentDraft(comment.id, { text: event.target.value })} placeholder={draft.mode === 'private' ? 'Private reply to this registered commenter...' : 'Reply publicly to this thread...'} />
                  <button className="admin-btn admin-btn-primary" type="submit" disabled={busy || !draft.text.trim()}>Send {draft.mode === 'private' ? 'private message' : 'public reply'}</button>
                </form>
              </article>
            );
          })}
        </div>
      </section>

      {deleteTarget && (
        <div className="admin-modal-overlay is-open admin-delete-modal admin-glass-modal">
          <section className="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="admin-inbox-delete-title">
            <div className="admin-modal-icon"><Icon name="trash" className="w-5 h-5" /></div>
            <h2 id="admin-inbox-delete-title">Delete this item?</h2>
            <p>This permanently removes it for everyone. Deleting a comment also removes its public replies.</p>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" disabled={busy} onClick={deleteItem}>{busy ? 'Deleting…' : 'Delete permanently'}</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default function AdminMessages() {
  return <AdminLayout active="messages" title="Messages" subtitle="Private conversations and public comment threads"><AdminMessagesInner /></AdminLayout>;
}
