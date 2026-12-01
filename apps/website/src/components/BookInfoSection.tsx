import React, { useEffect, useState } from 'react';
import { BookInfo } from '@digital-library/types';
import { fetchBookInfos } from '../services/api';

const PREVIEW_CHAR_LIMIT = 420;

interface BookInfoCardProps {
  book: BookInfo;
}

const BookInfoCard: React.FC<BookInfoCardProps> = ({ book }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const paragraphs = (book.description || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const isLongDescription =
    (book.description || '').length > PREVIEW_CHAR_LIMIT || paragraphs.length > 2;

  const visibleParagraphs =
    isExpanded || !isLongDescription
      ? paragraphs
      : paragraphs.slice(0, 1).map((first) =>
          first.length > PREVIEW_CHAR_LIMIT
            ? `${first.slice(0, PREVIEW_CHAR_LIMIT).trimEnd()}...`
            : first
        );

  return (
    <article
      className="book-info-card"
      style={{
        width: '100%',
        backgroundColor: '#fcfbf9',
        borderRadius: '12px',
        border: '1px solid #e6dbcb',
        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.05)',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Top Banner Accent matching AuthorBioSection */}
      <div
        style={{
          height: '6px',
          background: 'linear-gradient(90deg, #3b0f1b 0%, #b8860b 50%, #3b0f1b 100%)',
        }}
      />

      <div className="book-info-card-inner">
        <div className="book-info-card-layout">
          {/* Book Image Column */}
          <div className="book-info-cover-col">
            <div className="book-info-cover-frame">
              {!imgError && book.imageUrl ? (
                <img
                  src={book.imageUrl}
                  alt={`Cover of ${book.name}`}
                  loading="lazy"
                  decoding="async"
                  onError={() => setImgError(true)}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '16px',
                    textAlign: 'center',
                    color: '#7a6855',
                    fontFamily: '"Playfair Display", "Georgia", serif',
                    fontSize: '0.95rem',
                  }}
                >
                  {book.name}
                </div>
              )}
            </div>
          </div>

          {/* Book Name & About the Book Column */}
          <div className="book-info-content-col">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '10px',
              }}
            >
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  letterSpacing: '1.5px',
                  color: '#b8860b',
                  textTransform: 'uppercase',
                  fontFamily: 'var(--font-calibre)',
                }}
              >
                About the Book
              </span>
              <div
                style={{
                  flex: 1,
                  height: '1px',
                  background: 'rgba(184, 134, 11, 0.25)',
                }}
              />
            </div>

            <h3
              style={{
                fontFamily: '"Playfair Display", "Georgia", serif',
                fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)',
                fontWeight: 600,
                color: '#1a0e05',
                margin: '0 0 14px 0',
                lineHeight: 1.3,
              }}
            >
              {book.name}
            </h3>

            <div
              style={{
                fontFamily: 'var(--font-calibre)',
                fontSize: '0.98rem',
                color: '#334155',
                lineHeight: 1.75,
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {visibleParagraphs.map((para, idx) => (
                <p key={idx} style={{ margin: 0, fontFamily: 'var(--font-calibre)' }}>
                  {para}
                </p>
              ))}
            </div>

            {isLongDescription && (
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                style={{
                  marginTop: '18px',
                  alignSelf: 'flex-start',
                  background: 'none',
                  border: '1px solid #b8860b',
                  color: '#b8860b',
                  padding: '8px 18px',
                  borderRadius: '20px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease',
                  fontFamily: 'var(--font-calibre)',
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.backgroundColor = '#b8860b';
                  e.currentTarget.style.color = '#ffffff';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#b8860b';
                }}
              >
                {isExpanded ? 'Show Less ▲' : 'Read More ▼'}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

export const BookInfoSection: React.FC = () => {
  const [books, setBooks] = useState<BookInfo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchBookInfos()
      .then((data) => {
        if (!active) return;
        setBooks(Array.isArray(data) ? data : []);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load book information at the moment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="book-information"
      aria-labelledby="book-information-heading"
      style={{ width: '100%', marginTop: '48px' }}
    >
      {/* Centered Section Header matching InfoCards */}
      <div
        style={{
          width: '100%',
          textAlign: 'center',
          marginBottom: '26px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <h2
          id="book-information-heading"
          style={{
            fontFamily: '"Playfair Display", "Cinzel", "Georgia", serif',
            fontSize: 'clamp(1.4rem, 4.5vw, 2.1rem)',
            fontWeight: 700,
            color: '#8b1e2d',
            letterSpacing: 'clamp(1px, 0.5vw, 3px)',
            textTransform: 'uppercase',
            margin: 0,
          }}
        >
          Book Information
        </h2>
        <div
          style={{
            width: '70px',
            height: '3.5px',
            backgroundColor: '#dfb76c',
            marginTop: '10px',
            borderRadius: '2px',
          }}
        />
      </div>

      {loading ? (
        <div
          style={{
            backgroundColor: '#fcfbf9',
            borderRadius: '12px',
            border: '1px solid #e6dbcb',
            padding: '36px 24px',
            textAlign: 'center',
            color: '#7a6855',
            fontFamily: 'var(--font-calibre)',
          }}
        >
          Loading book information...
        </div>
      ) : error ? (
        <div
          style={{
            backgroundColor: '#fcfbf9',
            borderRadius: '12px',
            border: '1px solid #e6dbcb',
            padding: '32px 24px',
            textAlign: 'center',
            color: '#8b1e2d',
            fontFamily: 'var(--font-calibre)',
          }}
        >
          {error}
        </div>
      ) : books.length === 0 ? (
        <div
          style={{
            backgroundColor: '#fcfbf9',
            borderRadius: '12px',
            border: '1px solid #e6dbcb',
            padding: '36px 24px',
            textAlign: 'center',
            color: '#7a6855',
            fontFamily: 'var(--font-calibre)',
          }}
        >
          Book information entries will appear here once published from the Admin Panel.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', width: '100%' }}>
          {books.map((book) => (
            <BookInfoCard key={book.id} book={book} />
          ))}
        </div>
      )}
    </section>
  );
};
