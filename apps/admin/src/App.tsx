import React, { useState, useEffect } from 'react';
import { Sidebar, AdminTab } from './components/Sidebar';
import { DashboardPage } from './pages/DashboardPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { BookManagementPage } from './pages/BookManagementPage';
import { BookInfoManagementPage } from './pages/BookInfoManagementPage';
import { VisitorManagementPage } from './pages/VisitorManagementPage';
import { OrdersPage } from './pages/OrdersPage';
import { LoginPage } from './pages/LoginPage';

export const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Simple persistence for auth
  useEffect(() => {
    const storedAuth = localStorage.getItem('adminAuth');
    if (storedAuth === 'true') {
      setIsAuthenticated(true);
    }
  }, []);

  const handleLogin = () => {
    setIsAuthenticated(true);
    localStorage.setItem('adminAuth', 'true');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('adminAuth');
    localStorage.removeItem('adminToken');
  };

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage />;
      case 'users':
        return <UserManagementPage />;
      case 'books':
        return <BookManagementPage />;
      case 'book-info':
        return <BookInfoManagementPage />;
      case 'visitors':
        return <VisitorManagementPage />;
      case 'orders':
        return <OrdersPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="admin-layout-shell">
      <Sidebar activeTab={activeTab} onSelectTab={(tab) => setActiveTab(tab)} onLogout={handleLogout} />
      <main className="admin-main-area">
        {renderTabContent()}
      </main>
    </div>
  );
};
