import React, { useState, useEffect } from 'react';
import { Book, User } from '@digital-library/types';
import { fetchUsers, toggleBlockUser, deleteUser, fetchAdminBooks, grantBookAccess, revokeBookAccess } from '../services/adminApi';
import { formatCurrency, formatDate } from '@digital-library/utils';

interface ManualBookGrant {
  id: string;
  bookId: string;
  bookTitle: string;
  adminId: string;
  createdAt: string;
}

type AdminUserRow = User & {
  manualBookAccesses?: ManualBookGrant[];
};

export const UserManagementPage: React.FC = () => {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [selectedUserPurchases, setSelectedUserPurchases] = useState<any[] | null>(null);

  // Grant Book Access popup state
  const [grantTargetUser, setGrantTargetUser] = useState<AdminUserRow | null>(null);
  const [availableBooks, setAvailableBooks] = useState<Book[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string>('');
  const [loadingBooks, setLoadingBooks] = useState<boolean>(false);
  const [isGranting, setIsGranting] = useState<boolean>(false);
  const [grantFeedback, setGrantFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Remove Book Access confirmation popup state
  const [removeTargetUser, setRemoveTargetUser] = useState<AdminUserRow | null>(null);
  const [removeBookId, setRemoveBookId] = useState<string>('');
  const [isRemoving, setIsRemoving] = useState<boolean>(false);
  const [removeFeedback, setRemoveFeedback] = useState<string | null>(null);

  const loadUsers = async () => {
    const data = await fetchUsers();
    setUsers(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleToggleBlock = async (userId: string) => {
    await toggleBlockUser(userId);
    loadUsers();
  };

  const handleDelete = async (userId: string) => {
    if (window.confirm('Are you sure you want to delete this user account?')) {
      await deleteUser(userId);
      loadUsers();
    }
  };

  const handleOpenGrantModal = async (user: AdminUserRow) => {
    setGrantTargetUser(user);
    setGrantFeedback(null);
    setLoadingBooks(true);
    try {
      const books = await fetchAdminBooks();
      const list = Array.isArray(books) ? books : [];
      setAvailableBooks(list);
      setSelectedBookId(list.length > 0 ? list[0].id : '');
    } catch {
      setAvailableBooks([]);
      setSelectedBookId('');
      setGrantFeedback({ type: 'error', message: 'Failed to load books list.' });
    } finally {
      setLoadingBooks(false);
    }
  };

  const handleCloseGrantModal = () => {
    if (isGranting) return;
    setGrantTargetUser(null);
    setGrantFeedback(null);
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantTargetUser || !selectedBookId) return;

    setIsGranting(true);
    setGrantFeedback(null);
    try {
      const result = await grantBookAccess(grantTargetUser.id, selectedBookId);
      const grantedBook = availableBooks.find((b) => b.id === selectedBookId);
      setUsers((prev) =>
        prev.map((row) =>
          row.id === grantTargetUser.id
            ? {
                ...row,
                manualBookAccesses: [
                  ...(row.manualBookAccesses || []).filter((a) => a.bookId !== selectedBookId),
                  {
                    id: result?.access?.id || `grant-${Date.now()}`,
                    bookId: selectedBookId,
                    bookTitle: result?.access?.book?.title || grantedBook?.title || 'Book',
                    adminId: result?.access?.adminId || '',
                    createdAt: result?.access?.createdAt || new Date().toISOString(),
                  },
                ],
              }
            : row
        )
      );
      setGrantTargetUser(null);
      setGrantFeedback(null);
      await loadUsers();
    } catch (err: any) {
      setGrantFeedback({
        type: 'error',
        message: err?.message || 'Failed to grant book access.',
      });
    } finally {
      setIsGranting(false);
    }
  };

  const handleOpenRemoveModal = (user: AdminUserRow) => {
    const grants = user.manualBookAccesses || [];
    setRemoveTargetUser(user);
    setRemoveBookId(grants.length > 0 ? grants[0].bookId : '');
    setRemoveFeedback(null);
  };

  const handleCloseRemoveModal = () => {
    if (isRemoving) return;
    setRemoveTargetUser(null);
    setRemoveBookId('');
    setRemoveFeedback(null);
  };

  const handleConfirmRemoveAccess = async () => {
    if (!removeTargetUser || !removeBookId) return;

    setIsRemoving(true);
    setRemoveFeedback(null);
    try {
      await revokeBookAccess(removeTargetUser.id, removeBookId);
      setUsers((prev) =>
        prev.map((row) =>
          row.id === removeTargetUser.id
            ? {
                ...row,
                manualBookAccesses: (row.manualBookAccesses || []).filter((a) => a.bookId !== removeBookId),
              }
            : row
        )
      );
      setRemoveTargetUser(null);
      setRemoveBookId('');
      await loadUsers();
    } catch (err: any) {
      setRemoveFeedback(err?.message || 'Failed to remove book access.');
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h2 style={{ fontSize: '1.6rem', fontWeight: 700, fontFamily: 'var(--font-heading)', color: 'var(--text-primary)' }}>
          User Management
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Inspect registered scholars, block suspicious access, and review purchase history.</p>
      </div>

      <div className="table-container">
        <table className="admin-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Provider</th>
              <th>Role</th>
              <th>Status</th>
              <th>Joined Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <img src={u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.name}`} alt={u.name} style={{ width: '32px', height: '32px', borderRadius: '50%' }} />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{u.name}</span>
                  </div>
                </td>
                <td>{u.email}</td>
                <td>
                  <span className="badge badge-info">{u.provider.toUpperCase()}</span>
                </td>
                <td>
                  <span className={`badge ${u.role === 'ADMIN' ? 'badge-warning' : 'badge-success'}`}>{u.role}</span>
                </td>
                <td>
                  <span className={`badge ${u.isBlocked ? 'badge-danger' : 'badge-success'}`}>{u.isBlocked ? 'BLOCKED' : 'ACTIVE'}</span>
                </td>
                <td>{formatDate(u.createdAt)}</td>
                <td>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      onClick={() => handleToggleBlock(u.id)}
                      className={`btn ${u.isBlocked ? 'btn-success' : 'btn-amber'}`}
                      style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                    >
                      {u.isBlocked ? 'Unblock' : 'Block'}
                    </button>

                    <button
                      onClick={() => handleDelete(u.id)}
                      className="btn btn-danger"
                      style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                    >
                      Delete
                    </button>

                    {(u.manualBookAccesses && u.manualBookAccesses.length > 0) ? (
                      <button
                        onClick={() => handleOpenRemoveModal(u)}
                        className="btn btn-danger"
                        style={{ padding: '4px 8px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                      >
                        Remove Access
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenGrantModal(u)}
                        className="btn btn-primary"
                        style={{ padding: '4px 8px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                      >
                        Grant Book Access
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Book Selection Popup for Grant Book Access */}
      {grantTargetUser && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 400,
          }}
        >
          <div className="admin-card" style={{ maxWidth: '460px', width: '100%', position: 'relative' }}>
            <button
              type="button"
              onClick={handleCloseGrantModal}
              aria-label="Close modal"
              style={{
                position: 'absolute',
                top: 16,
                right: 16,
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '1.1rem',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>

            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, fontFamily: 'var(--font-heading)', color: 'var(--primary-blue)', marginBottom: '8px' }}>
              Grant Book Access
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              User: <strong>{grantTargetUser.name}</strong> ({grantTargetUser.email})
            </p>

            {grantFeedback && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '4px',
                  marginBottom: '14px',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  background: grantFeedback.type === 'success' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                  color: grantFeedback.type === 'success' ? '#065f46' : '#991b1b',
                  border: `1px solid ${grantFeedback.type === 'success' ? '#10b981' : '#ef4444'}`,
                }}
              >
                {grantFeedback.message}
              </div>
            )}

            <form onSubmit={handleGrantSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label
                  htmlFor="grant-book-select"
                  style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600, display: 'block', marginBottom: '6px' }}
                >
                  Select Book
                </label>
                {loadingBooks ? (
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', padding: '8px 0' }}>
                    Loading available books...
                  </div>
                ) : availableBooks.length === 0 ? (
                  <div style={{ fontSize: '0.86rem', color: '#dc2626', padding: '8px 0' }}>
                    No books found.
                  </div>
                ) : (
                  <select
                    id="grant-book-select"
                    value={selectedBookId}
                    onChange={(e) => setSelectedBookId(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-blue)',
                      background: 'var(--bg-card-alt)',
                      color: 'var(--text-primary)',
                      fontFamily: 'var(--font-body)',
                      fontSize: '0.9rem',
                    }}
                  >
                    {availableBooks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={handleCloseGrantModal}
                  disabled={isGranting}
                  className="btn"
                  style={{ background: 'var(--bg-blue-tint)', color: 'var(--primary-blue)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGranting || loadingBooks || !selectedBookId}
                  className="btn btn-primary"
                >
                  {isGranting ? 'Granting...' : 'Grant Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirmation Popup for Removing Manual Book Access */}
      {removeTargetUser && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 400,
          }}
        >
          <div className="admin-card" style={{ maxWidth: '460px', width: '100%', position: 'relative' }}>
            <button
              type="button"
              onClick={handleCloseRemoveModal}
              aria-label="Close modal"
              style={{
                position: 'absolute',
                top: 16,
                right: 16,
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '1.1rem',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>

            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, fontFamily: 'var(--font-heading)', color: '#dc2626', marginBottom: '8px' }}>
              Remove Book Access
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '14px' }}>
              Are you sure you want to remove manually granted book access for <strong>{removeTargetUser.name}</strong> ({removeTargetUser.email})?
            </p>

            {(removeTargetUser.manualBookAccesses || []).length > 1 ? (
              <div style={{ marginBottom: '14px' }}>
                <label
                  htmlFor="remove-book-select"
                  style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600, display: 'block', marginBottom: '6px' }}
                >
                  Select Granted Book to Remove
                </label>
                <select
                  id="remove-book-select"
                  value={removeBookId}
                  onChange={(e) => setRemoveBookId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '4px',
                    border: '1px solid var(--border-blue)',
                    background: 'var(--bg-card-alt)',
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-body)',
                    fontSize: '0.9rem',
                  }}
                >
                  {(removeTargetUser.manualBookAccesses || []).map((g) => (
                    <option key={g.id} value={g.bookId}>
                      {g.bookTitle}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', marginBottom: '14px' }}>
                Book: <strong>{(removeTargetUser.manualBookAccesses || [])[0]?.bookTitle}</strong>
              </p>
            )}

            {removeFeedback && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '4px',
                  marginBottom: '14px',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  background: 'rgba(239, 68, 68, 0.14)',
                  color: '#991b1b',
                  border: '1px solid #ef4444',
                }}
              >
                {removeFeedback}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={handleCloseRemoveModal}
                disabled={isRemoving}
                className="btn"
                style={{ background: 'var(--bg-blue-tint)', color: 'var(--primary-blue)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveAccess}
                disabled={isRemoving || !removeBookId}
                className="btn btn-danger"
              >
                {isRemoving ? 'Removing...' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
