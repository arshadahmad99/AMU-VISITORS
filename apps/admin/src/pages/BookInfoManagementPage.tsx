import React, { useEffect, useMemo, useState } from 'react';
import { BookInfo } from '@digital-library/types';
import {
  fetchAdminBookInfos,
  createBookInfo,
  updateBookInfo,
  deleteBookInfo,
} from '../services/adminApi';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const ALLOWED_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

export const BookInfoManagementPage: React.FC = () => {
  const [books, setBooks] = useState<BookInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create / Edit modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<BookInfo | null>(null);
  const [bookName, setBookName] = useState('');
  const [bookDescription, setBookDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete confirmation & full image preview modal state
  const [deleteTarget, setDeleteTarget] = useState<BookInfo | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  const loadBooks = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminBookInfos();
      setBooks(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.response?.data?.error || err?.message || 'Failed to load book information.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBooks();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Manage object URL lifecycle for live image preview
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(editingBook?.imageUrl || '');
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile, editingBook]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q)
    );
  }, [books, searchQuery]);

  const openCreateModal = () => {
    setEditingBook(null);
    setBookName('');
    setBookDescription('');
    setSelectedFile(null);
    setPreviewUrl('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (book: BookInfo) => {
    setEditingBook(book);
    setBookName(book.name);
    setBookDescription(book.description);
    setSelectedFile(null);
    setPreviewUrl(book.imageUrl);
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (isSubmitting) return;
    setIsFormOpen(false);
    setEditingBook(null);
    setSelectedFile(null);
    setFormError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_TYPES.has(file.type.toLowerCase()) || !ALLOWED_EXTS.has(ext)) {
      setFormError('Invalid image format. Please upload a JPG, JPEG, PNG, WEBP, or GIF image.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setFormError('Image size must be 10 MB or smaller.');
      e.target.value = '';
      return;
    }

    setFormError(null);
    setSelectedFile(file);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = bookName.trim();
    const trimmedDesc = bookDescription.trim();

    if (!trimmedName) {
      setFormError('Book Name is required.');
      return;
    }
    if (trimmedName.length > 300) {
      setFormError('Book Name must be 300 characters or fewer.');
      return;
    }
    if (!trimmedDesc) {
      setFormError('About the Book description is required.');
      return;
    }
    if (!editingBook && !selectedFile) {
      setFormError('Please upload a book cover image.');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', trimmedName);
      formData.append('description', trimmedDesc);
      if (selectedFile) {
        formData.append('image', selectedFile);
      }

      if (editingBook) {
        await updateBookInfo(editingBook.id, formData);
        setToast({
          type: 'success',
          message: `Book "${trimmedName}" updated successfully.`,
        });
      } else {
        await createBookInfo(formData);
        setToast({
          type: 'success',
          message: `Book "${trimmedName}" created and published successfully.`,
        });
      }

      setIsFormOpen(false);
      setEditingBook(null);
      setSelectedFile(null);
      await loadBooks();
    } catch (err: any) {
      const msg = err?.message || 'Failed to save book information.';
      setFormError(msg);
      setToast({ type: 'error', message: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteBookInfo(deleteTarget.id);
      setToast({
        type: 'success',
        message: `Book "${deleteTarget.name}" deleted successfully.`,
      });
      setDeleteTarget(null);
      await loadBooks();
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Failed to delete book information.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700, fontFamily: 'var(--font-heading)', color: 'var(--text-primary)', margin: 0 }}>
            Book Information Management
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '4px 0 0 0' }}>
            Publish and manage book covers, titles, and overviews displayed in the public Book Information section.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="btn btn-primary"
          style={{ padding: '10px 20px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
        >
          <span>➕</span> Add New Book
        </button>
      </div>

      {/* Toast Notification Banner */}
      {toast && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: '4px',
            background: toast.type === 'success' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
            color: toast.type === 'success' ? '#065f46' : '#991b1b',
            border: `1px solid ${toast.type === 'success' ? '#10b981' : '#ef4444'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          <span>{toast.type === 'success' ? '✅ ' : '❌ '}{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1rem' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Search & Stats Bar */}
      <div className="admin-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', padding: '16px 20px' }}>
        <div style={{ flex: '1 1 260px', maxWidth: '420px' }}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by book name or description..."
            aria-label="Search book information"
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '4px',
              border: '1px solid var(--border-blue)',
              background: 'var(--bg-card-alt)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-body)',
              fontSize: '0.9rem',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          <span>
            Total Books: <strong style={{ color: 'var(--primary-blue)' }}>{books.length}</strong>
          </span>
          <button
            type="button"
            onClick={loadBooks}
            className="btn"
            style={{ background: 'var(--bg-blue-tint)', color: 'var(--primary-blue)', padding: '7px 12px' }}
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Book List */}
      {loading ? (
        <div className="admin-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-secondary)' }}>
          Loading book information records...
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="admin-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-secondary)' }}>
          <p style={{ margin: '0 0 14px 0', fontSize: '1rem' }}>
            {books.length === 0
              ? 'No book information entries published yet.'
              : 'No books match your search query.'}
          </p>
          {books.length === 0 && (
            <button type="button" onClick={openCreateModal} className="btn btn-primary">
              ➕ Create Your First Book
            </button>
          )}
        </div>
      ) : (
        <div className="book-info-grid">
          {filteredBooks.map((item) => (
            <article
              key={item.id}
              className="admin-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '16px',
                borderTop: '4px solid var(--accent-gold)',
              }}
            >
              <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                <button
                  type="button"
                  onClick={() => setLightboxImage({ url: item.imageUrl, title: item.name })}
                  title="Click to preview cover image"
                  style={{
                    flexShrink: 0,
                    width: '96px',
                    height: '132px',
                    padding: 0,
                    border: '1px solid var(--border-light)',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    background: '#f7f4ed',
                    cursor: 'zoom-in',
                  }}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </button>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3
                    style={{
                      margin: '0 0 8px 0',
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      fontFamily: 'var(--font-heading)',
                      color: 'var(--primary-blue)',
                      lineHeight: 1.3,
                      wordBreak: 'break-word',
                    }}
                  >
                    {item.name}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.88rem',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.55,
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.description}
                  </p>
                </div>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border-light)',
                  paddingTop: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Updated {new Date(item.updatedAt || item.createdAt).toLocaleDateString()}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="btn btn-amber"
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                  >
                    ✏️ Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="btn btn-danger"
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* CREATE / EDIT BOOK MODAL */}
      {isFormOpen && (
        <div className="book-info-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="book-info-modal-title">
          <div className="admin-card book-info-modal-card">
            <button
              type="button"
              onClick={closeFormModal}
              aria-label="Close modal"
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '1.2rem',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>

            <h3
              id="book-info-modal-title"
              style={{
                fontSize: '1.35rem',
                fontWeight: 700,
                fontFamily: 'var(--font-heading)',
                color: 'var(--primary-blue)',
                margin: '0 0 16px 0',
                paddingRight: '28px',
              }}
            >
              {editingBook ? '✏️ Update Book Information' : '📖 Add New Book Information'}
            </h3>

            {formError && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  marginBottom: '16px',
                  borderRadius: '4px',
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid #ef4444',
                  color: '#991b1b',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                }}
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div className="book-info-form-layout">
                {/* Image Upload & Live Preview Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '180px',
                      aspectRatio: '3 / 4',
                      borderRadius: '6px',
                      border: '2px dashed var(--border-blue)',
                      background: '#f7f4ed',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                      position: 'relative',
                    }}
                  >
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Book cover preview"
                        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                      />
                    ) : (
                      <div style={{ textAlign: 'center', padding: '12px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        No Cover Image Selected
                      </div>
                    )}
                  </div>

                  <label
                    style={{
                      width: '100%',
                      maxWidth: '180px',
                      textAlign: 'center',
                      padding: '8px 12px',
                      borderRadius: '4px',
                      background: 'var(--bg-blue-tint)',
                      border: '1px solid var(--border-blue)',
                      color: 'var(--primary-blue)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {editingBook || selectedFile ? '🔄 Replace Cover Image' : '📤 Upload Cover Image'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {selectedFile && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textAlign: 'center', wordBreak: 'break-word' }}>
                      <div>{selectedFile.name}</div>
                      <div>({formatFileSize(selectedFile.size)})</div>
                      {editingBook && (
                        <button
                          type="button"
                          onClick={() => setSelectedFile(null)}
                          style={{
                            marginTop: '4px',
                            background: 'none',
                            border: 'none',
                            color: '#dc2626',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                        >
                          Keep existing image
                        </button>
                      )}
                    </div>
                  )}

                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                    JPG, PNG, WEBP, GIF • Max 10 MB
                  </span>
                </div>

                {/* Text Fields Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label
                      htmlFor="book-info-name"
                      style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600, display: 'block', marginBottom: '6px' }}
                    >
                      Book Name <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      id="book-info-name"
                      type="text"
                      value={bookName}
                      onChange={(e) => setBookName(e.target.value)}
                      placeholder="Enter the title of the book"
                      maxLength={300}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-blue)',
                        background: 'var(--bg-card-alt)',
                        color: 'var(--text-primary)',
                        fontFamily: 'var(--font-body)',
                        fontSize: '0.95rem',
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="book-info-description"
                      style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600, display: 'block', marginBottom: '6px' }}
                    >
                      About the Book <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <textarea
                      id="book-info-description"
                      value={bookDescription}
                      onChange={(e) => setBookDescription(e.target.value)}
                      placeholder="Write a clear overview or description of the book..."
                      rows={8}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-blue)',
                        background: 'var(--bg-card-alt)',
                        color: 'var(--text-primary)',
                        fontFamily: 'var(--font-body)',
                        fontSize: '0.92rem',
                        lineHeight: 1.55,
                        resize: 'vertical',
                      }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid var(--border-light)', paddingTop: '14px' }}>
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={isSubmitting}
                  className="btn"
                  style={{ background: 'var(--bg-blue-tint)', color: 'var(--primary-blue)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : editingBook
                    ? 'Save Changes'
                    : 'Create & Publish Book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="book-info-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-book-info-title">
          <div className="admin-card" style={{ maxWidth: '440px', width: '100%' }}>
            <h3 id="delete-book-info-title" style={{ margin: '0 0 12px 0', color: '#dc2626', fontSize: '1.2rem', fontFamily: 'var(--font-heading)' }}>
              ⚠️ Confirm Book Deletion
            </h3>

            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '12px', padding: '10px', background: 'var(--bg-blue-tint)', borderRadius: '4px' }}>
              <img
                src={deleteTarget.imageUrl}
                alt={deleteTarget.name}
                style={{ width: '48px', height: '64px', objectFit: 'cover', borderRadius: '3px', flexShrink: 0 }}
              />
              <div style={{ fontWeight: 700, color: 'var(--primary-blue)', fontSize: '0.95rem', wordBreak: 'break-word' }}>
                {deleteTarget.name}
              </div>
            </div>

            <p style={{ margin: '0 0 18px 0', color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Are you sure you want to delete this book? This will remove the book record and its uploaded cover image permanently.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="btn"
                style={{ background: 'var(--bg-blue-tint)', color: 'var(--primary-blue)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="btn btn-danger"
              >
                {isDeleting ? 'Deleting...' : 'Delete Book'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COVER IMAGE LIGHTBOX PREVIEW MODAL */}
      {lightboxImage && (
        <div
          className="book-info-modal-overlay"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Book cover image preview"
          style={{ cursor: 'zoom-out' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              padding: '16px',
              borderRadius: '6px',
              maxWidth: '90vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              cursor: 'default',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
              <strong style={{ fontFamily: 'var(--font-heading)', color: 'var(--primary-blue)' }}>{lightboxImage.title}</strong>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close preview"
                style={{ background: 'none', border: 'none', fontSize: '1.1rem', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                ✕
              </button>
            </div>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              style={{ maxWidth: '80vw', maxHeight: '75vh', objectFit: 'contain', display: 'block', margin: '0 auto' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
