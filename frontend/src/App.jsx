import React, { useState, useEffect, lazy, Suspense } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Box,
  History,
  Receipt,
  ShieldCheck,
  MessageSquareHeart,
  LogOut,
  Settings,
  X,
  Menu,
  Store,
  KeyRound,
  User
} from 'lucide-react';
import { UIProvider } from './components/Common/UIProvider';
import { useUI } from './components/Common/UIContext';
import { PWAInstallButton, OfflineBanner } from './components/Common/PWAStatus';
import {
  apiRequest,
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  hasValidLocalSession,
  setAuthSession
} from './utils/api';

const Dashboard = lazy(() => import('./components/Admin/Dashboard'));
const MenuManagement = lazy(() => import('./components/Admin/MenuManagement'));
const HistoryHub = lazy(() => import('./components/Admin/HistoryHub'));
const PurchasesExpenses = lazy(() => import('./components/Admin/PurchasesExpenses'));
const UserManagement = lazy(() => import('./components/Admin/UserManagement'));
const FeedbackHub = lazy(() => import('./components/Admin/FeedbackHub'));
const POSTerminal = lazy(() => import('./components/POS/POSTerminal'));
const Login = lazy(() => import('./components/Auth/Login'));
const FeedbackForm = lazy(() => import('./components/Customer/FeedbackForm'));

const ViewFallback = () => (
  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm font-medium text-slate-600">
    Loading view...
  </div>
);

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'Sales (POS)', icon: ShoppingCart },
  { id: 'menu', label: 'Item Master', icon: Box },
  { id: 'history', label: 'History & Reports', icon: History },
  { id: 'expenses', label: 'Expenses & Stock', icon: Receipt },
  { id: 'users', label: 'User Management', icon: ShieldCheck },
  { id: 'feedback-hub', label: 'Feedback', icon: MessageSquareHeart }
];

const VALID_TABS = new Set(NAV_ITEMS.map((t) => t.id));

const AppContent = () => {
  const { notify, confirmAction } = useUI();
  const [activeView, setActiveView] = useState(() => {
    const hash = window.location.hash.replace('#/', '');
    return VALID_TABS.has(hash) ? hash : 'dashboard';
  });
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [user, setUser] = useState(() => getStoredUser());
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAuthToken()));
  const [authChecking, setAuthChecking] = useState(() => Boolean(getAuthToken()) && !hasValidLocalSession());
  const [currentTime, setCurrentTime] = useState(new Date());

  // Password modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const verifySession = async () => {
      const token = getAuthToken();
      if (!token) {
        setIsAuthenticated(false);
        setUser(null);
        setAuthChecking(false);
        return;
      }
      try {
        const res = await apiRequest('/auth/me');
        setUser(res.user);
        setAuthSession(token, res.user);
        setIsAuthenticated(true);
      } catch {
        clearAuthSession();
        setIsAuthenticated(false);
        setUser(null);
      } finally {
        setAuthChecking(false);
      }
    };
    verifySession();
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      clearAuthSession();
      setIsAuthenticated(false);
      setUser(null);
      notify.warning('Session expired. Please sign in again.');
    };
    window.addEventListener('mr-shakers-unauthorized', onUnauthorized);
    return () => window.removeEventListener('mr-shakers-unauthorized', onUnauthorized);
  }, [notify]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#/', '');
      if (hash === 'feedback') {
        setActiveView('feedback');
      } else if (VALID_TABS.has(hash)) {
        setActiveView(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    window.location.hash = isAuthenticated ? `#/${activeView}` : '#/login';
  }, [activeView, isAuthenticated]);

  const navigateTo = (viewId) => {
    if (viewId === 'feedback') {
      setActiveView('feedback');
    } else {
      setActiveView(VALID_TABS.has(viewId) ? viewId : 'dashboard');
    }
    setIsMobileMenuOpen(false);
  };

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    setIsAuthenticated(true);
    if (!VALID_TABS.has(activeView)) {
      setActiveView('dashboard');
    }
    notify.success(`Signed in as ${loggedInUser?.full_name || loggedInUser?.username}`);
  };

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: 'Sign Out?',
      message: 'End your current POS session and return to the login portal?',
      confirmLabel: 'Sign Out'
    });
    if (!ok) return;
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network errors
    }
    clearAuthSession();
    setIsAuthenticated(false);
    setUser(null);
    setIsMobileMenuOpen(false);
    notify.info('Signed out.');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!pwForm.currentPassword) return notify.error('Current password is required.');
    if (pwForm.newPassword.length < 6) return notify.error('New password must be at least 6 characters.');
    if (pwForm.newPassword !== pwForm.confirmPassword) return notify.error('Passwords do not match.');

    setPwSaving(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: {
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword
        }
      });
      notify.success('Password updated successfully.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setSettingsOpen(false);
    } catch (err) {
      notify.error(err.message || 'Failed to change password.');
    } finally {
      setPwSaving(false);
    }
  };

  if (authChecking) {
    return (
      <div className="h-screen w-full bg-slate-100 flex items-center justify-center">
        <p className="text-sm font-semibold text-slate-600">Checking session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<div className="min-h-screen w-full bg-slate-100" />}>
        <Login onLogin={handleLoginSuccess} />
      </Suspense>
    );
  }

  if (activeView === 'feedback') {
    return (
      <Suspense fallback={<div className="min-h-screen w-full bg-slate-100" />}>
        <FeedbackForm
          onCancel={() => navigateTo('feedback-hub')}
          onSubmitted={() => navigateTo('feedback-hub')}
        />
      </Suspense>
    );
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Dashboard';

  const renderSidebarContent = (collapsed = false, isMobile = false) => (
    <>
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
            <Store size={19} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-white truncate leading-none">
                MR. SHAKERS
              </h1>
              <span className="text-[11px] text-amber-400 font-medium">POS Terminal</span>
            </div>
          )}
        </div>
        {isMobile && (
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto scrollbar-thin">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => navigateTo(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition ${
                active
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              } ${collapsed && 'justify-center px-0'}`}
            >
              <item.icon size={17} className="shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2.5 shrink-0">
        <div
          className={`flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-slate-800/70 ${
            collapsed && 'justify-center px-0'
          }`}
        >
          <div className="w-7 h-7 rounded-md bg-slate-700 flex items-center justify-center text-amber-400 shrink-0">
            <User size={14} />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user?.full_name || user?.username}</p>
              <p className="text-[10px] text-amber-400 uppercase font-semibold">{user?.role}</p>
            </div>
          )}
        </div>

        <div className={`flex gap-1.5 ${collapsed && 'flex-col'}`}>
          <button
            onClick={() => {
              setIsMobileMenuOpen(false);
              setSettingsOpen(true);
            }}
            title="Password Settings"
            className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center gap-1.5 text-xs font-medium"
          >
            <Settings size={14} />
            {!collapsed && <span>Security</span>}
          </button>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="flex-1 py-2 rounded-lg bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white flex items-center justify-center gap-1.5 text-xs font-medium transition"
          >
            <LogOut size={14} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-slate-100 text-slate-900 overflow-hidden">
      {/* Desktop Sidebar (Hidden on mobile so mobile gets 100% screen width) */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-slate-900 text-white border-r border-slate-800 transition-all duration-200 ${
          isDesktopSidebarOpen ? 'w-56' : 'w-16'
        }`}
      >
        {renderSidebarContent(!isDesktopSidebarOpen, false)}
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[260] md:hidden flex">
          <div
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative w-64 max-w-[80vw] h-full bg-slate-900 text-white flex flex-col shadow-2xl z-10">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <OfflineBanner />
        <header className="h-14 bg-white border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>

            {/* Desktop Collapse Button */}
            <button
              onClick={() => setIsDesktopSidebarOpen((v) => !v)}
              className="hidden md:inline-flex p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              title="Toggle Sidebar"
              aria-label="Toggle Sidebar"
            >
              <Menu size={18} />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-slate-900 truncate">{activeNavLabel}</span>
              <span className="hidden sm:inline-block text-xs text-slate-600">• Downtown Branch #01</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-slate-600 shrink-0">
            <PWAInstallButton />
            <span className="font-medium tabular-nums hidden xs:inline sm:inline">
              {currentTime.toLocaleDateString([], { month: 'short', day: '2-digit' })} •{' '}
              {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-3 sm:p-5 scrollbar-thin">
          <Suspense fallback={<ViewFallback />}>
            <div className={activeView === 'pos' ? 'h-full' : 'hidden'}>
              <POSTerminal isActive={activeView === 'pos'} />
            </div>

            {activeView === 'dashboard' && <Dashboard onNavigate={navigateTo} />}
            {activeView === 'menu' && <MenuManagement />}
            {activeView === 'history' && <HistoryHub onJumpToPOS={() => navigateTo('pos')} />}
            {activeView === 'expenses' && <PurchasesExpenses defaultTab="purchases" />}
            {activeView === 'users' && <UserManagement currentUser={user} />}
            {activeView === 'feedback-hub' && (
              <FeedbackHub onOpenCustomerForm={() => navigateTo('feedback')} />
            )}
          </Suspense>
        </main>
      </div>

      {/* Password Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-[280] flex items-center justify-center p-4">
          <div onClick={() => setSettingsOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">Account Security</h3>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-700"
                aria-label="Close security settings"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <KeyRound size={14} className="text-amber-600" /> Change Password
              </h4>
              <input
                type="password"
                placeholder="Current Password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm outline-none"
              />
              <input
                type="password"
                placeholder="New Password (min 6 characters)"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm outline-none"
              />
              <input
                type="password"
                placeholder="Confirm New Password"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={pwSaving}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const App = () => (
  <UIProvider>
    <AppContent />
  </UIProvider>
);

export default App;
