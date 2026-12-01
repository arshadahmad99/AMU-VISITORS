import React, { useState } from 'react';

export type AdminTab = 'dashboard' | 'users' | 'books' | 'book-info' | 'visitors' | 'orders';

interface SidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab, onLogout }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const menuItems: { id: AdminTab; label: string; icon: string }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'users', label: 'User Management', icon: '👥' },
    { id: 'books', label: 'Book Management', icon: '📚' },
    { id: 'book-info', label: 'Book Information', icon: '📖' },
    { id: 'visitors', label: 'Visitor Records (.mdb)', icon: '🏛' },
    { id: 'orders', label: 'Orders & Sales', icon: '🛒' },
  ];

  const handleSelect = (tab: AdminTab) => {
    setMobileMenuOpen(false);
    onSelectTab(tab);
  };

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-inner">
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingLeft: '8px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '2px',
                background: 'var(--accent-gold)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.2rem',
              }}
            >
              🏛
            </div>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-heading)', color: 'var(--text-primary)' }}>
                ADMIN PANEL
              </h2>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Digital Library System</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? '✕ Close' : '☰ Menu'}
          </button>
        </div>

        {/* Menu Items */}
        <div className={`admin-sidebar-nav-wrap ${mobileMenuOpen ? 'is-open' : ''}`}>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {menuItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 16px',
                    borderRadius: '2px',
                    border: 'none',
                    background: isActive ? 'var(--primary-blue)' : 'transparent',
                    color: isActive ? '#fff' : 'var(--text-secondary)',
                    fontWeight: isActive ? 600 : 500,
                    fontSize: '0.9rem',
                    fontFamily: 'var(--font-body)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="admin-sidebar-footer-mobile" style={{ borderTop: '1px solid var(--border-light)', paddingTop: '16px', marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <a
              href="http://localhost:3000"
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                color: 'var(--primary-blue)',
                textDecoration: 'none',
                fontSize: '0.85rem',
                fontWeight: 600,
                padding: '8px 12px',
                borderRadius: '2px',
                background: 'var(--bg-blue-tint)',
                fontFamily: 'var(--font-body)'
              }}
            >
              🌐 View Public Website ↗
            </a>
            <button
              onClick={onLogout}
              className="btn"
              style={{
                background: 'rgba(220, 38, 38, 0.1)',
                color: '#dc2626',
                width: '100%',
                textAlign: 'left'
              }}
            >
              🚪 Logout
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
