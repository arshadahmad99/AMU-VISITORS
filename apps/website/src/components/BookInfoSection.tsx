import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookInfo } from '@digital-library/types';
import { fetchBookInfos } from '../services/api';

const SHORT_DESC_CHAR_LIMIT = 175;

interface BookInfoCardProps {
  book: BookInfo;
  onReadMore: (book: BookInfo) => void;
}

const BookInfoCard: React.FC<BookInfoCardProps> = ({ book, onReadMore }) => {
  const [imgError, setImgError] = useState(false);

  const normalizedDesc = (book.description || '').replace(/\s+/g, ' ').trim();
  const isTruncated = normalizedDesc.length > SHORT_DESC_CHAR_LIMIT;
  const shortDesc = isTruncated
    ? `${normalizedDesc.slice(0, SHORT_DESC_CHAR_LIMIT).trimEnd()}...`
    : normalizedDesc;

  return (
    <article
      className="book-info-carousel-card"
      style={{
        backgroundColor: '#fcfbf9',
        borderRadius: '12px',
        border: '1px solid #e6dbcb',
        boxShadow: '0 8px 26px rgba(0, 0, 0, 0.05)',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Banner Accent matching AuthorBioSection */}
      <div
        style={{
          height: '6px',
          flexShrink: 0,
          background: 'linear-gradient(90deg, #3b0f1b 0%, #b8860b 50%, #3b0f1b 100%)',
        }}
      />

      <div className="book-info-carousel-card-body">
        {/* Book Cover Image */}
        <div className="book-info-carousel-cover-wrap">
          <div className="book-info-carousel-cover-frame">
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
                  padding: '14px',
                  textAlign: 'center',
                  color: '#7a6855',
                  fontFamily: '"Playfair Display", "Georgia", serif',
                  fontSize: '0.9rem',
                }}
              >
                {book.name}
              </div>
            )}
          </div>
        </div>

        {/* Book Details */}
        <div className="book-info-carousel-text-wrap">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '8px',
            }}
          >
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '1.4px',
                color: '#b8860b',
                textTransform: 'uppercase',
                fontFamily: 'var(--font-calibre)',
                whiteSpace: 'nowrap',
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

          <h3 className="book-info-carousel-title" title={book.name}>
            {book.name}
          </h3>

          <p className="book-info-carousel-desc">{shortDesc}</p>

          {isTruncated && (
            <button
              type="button"
              onClick={() => onReadMore(book)}
              className="book-info-read-more-btn"
            >
              Read More →
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export const BookInfoSection: React.FC = () => {
  const [books, setBooks] = useState<BookInfo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBook, setSelectedBook] = useState<BookInfo | null>(null);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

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

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }

    const maxScroll = el.scrollWidth - el.clientWidth;
    const threshold = 4;
    setCanScrollLeft(el.scrollLeft > threshold);
    setCanScrollRight(maxScroll - el.scrollLeft > threshold);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    updateScrollState();
    if (!el) return;

    const timer = setTimeout(updateScrollState, 120);
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
    }

    return () => {
      clearTimeout(timer);
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      observer?.disconnect();
    };
  }, [books, updateScrollState]);

  useEffect(() => {
    if (!selectedBook) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBook(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBook]);

  const handleScrollBy = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;

    const firstCard = el.querySelector<HTMLElement>('.book-info-carousel-card');
    const computed = window.getComputedStyle(el);
    const gap = parseFloat(computed.columnGap || computed.gap) || 22;
    const step = firstCard ? firstCard.offsetWidth + gap : Math.max(260, el.clientWidth * 0.8);

    el.scrollBy({
      left: direction * step,
      behavior: 'smooth',
    });
  };

  const isScrollable = canScrollLeft || canScrollRight;

  return (
    <section
      id="book-information"
      aria-labelledby="book-information-heading"
      style={{ width: '100%', maxWidth: '100%', marginTop: '48px', overflow: 'hidden' }}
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
        <div
          className={`book-info-carousel-wrapper ${
            isScrollable ? 'has-arrows' : 'no-arrows'
          }`}
        >
          {isScrollable && (
            <button
              type="button"
              className="book-info-nav-arrow book-info-nav-prev"
              onClick={() => handleScrollBy(-1)}
              disabled={!canScrollLeft}
              aria-label="Scroll to previous books"
              title="Previous books"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}

          <div
            ref={trackRef}
            className={`book-info-carousel-track ${
              !isScrollable ? 'is-centered' : ''
            }`}
            role="region"
            aria-label="Book Information Carousel"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                handleScrollBy(-1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                handleScrollBy(1);
              }
            }}
          >
            {books.map((book) => (
              <BookInfoCard
                key={book.id}
                book={book}
                onReadMore={(target) => setSelectedBook(target)}
              />
            ))}
          </div>

          {isScrollable && (
            <button
              type="button"
              className="book-info-nav-arrow book-info-nav-next"
              onClick={() => handleScrollBy(1)}
              disabled={!canScrollRight}
              aria-label="Scroll to next books"
              title="Next books"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* Full Book Details Modal for truncated descriptions */}
      {selectedBook && (
        <div
          className="book-info-detail-overlay"
          onClick={() => setSelectedBook(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-info-detail-title"
        >
          <div
            className="book-info-detail-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                height: '6px',
                background: 'linear-gradient(90deg, #3b0f1b 0%, #b8860b 50%, #3b0f1b 100%)',
              }}
            />

            <button
              type="button"
              onClick={() => setSelectedBook(null)}
              aria-label="Close book details"
              className="book-info-detail-close"
            >
              ✕
            </button>

            <div className="book-info-detail-body">
              <div className="book-info-detail-cover">
                <img
                  src={selectedBook.imageUrl}
                  alt={`Cover of ${selectedBook.name}`}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    letterSpacing: '1.5px',
                    color: '#b8860b',
                    textTransform: 'uppercase',
                    marginBottom: '8px',
                    fontFamily: 'var(--font-calibre)',
                  }}
                >
                  About the Book
                </div>
                <h3
                  id="book-info-detail-title"
                  style={{
                    fontFamily: '"Playfair Display", "Georgia", serif',
                    fontSize: 'clamp(1.3rem, 2.5vw, 1.75rem)',
                    fontWeight: 700,
                    color: '#1a0e05',
                    margin: '0 0 14px 0',
                    lineHeight: 1.3,
                  }}
                >
                  {selectedBook.name}
                </h3>
                <div
                  style={{
                    fontFamily: 'var(--font-calibre)',
                    fontSize: '0.98rem',
                    color: '#334155',
                    lineHeight: 1.75,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {selectedBook.description}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
