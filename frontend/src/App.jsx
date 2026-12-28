import React, { useState, useEffect } from 'react';
import {
  ShoppingCart,
  Settings,
  LogOut,
  PieChart,
  Users,
  Box,
  CalendarDays,
  CalendarRange,
  BarChart2,
  Receipt,
  ShoppingBag,
  FileText,
  MessageSquareHeart,
  X,
  Menu,
  KeyRound,
  ShieldCheck
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import Dashboard from './components/Admin/Dashboard';
import MenuManagement from './components/Admin/MenuManagement';
import DailySalesHistory from './components/Admin/DailySalesHistory';
import WeeklyReport from './components/Admin/WeeklyReport';
import MonthlyReport from './components/Admin/MonthlyReport';
import PurchasesExpenses from './components/Admin/PurchasesExpenses';
import ReportsCenter from './components/Admin/ReportsCenter';
import UserManagement from './components/Admin/UserManagement';
import FeedbackHub from './components/Admin/FeedbackHub';
import POSTerminal from './components/POS/POSTerminal';
import Login from './components/Auth/Login';
import FeedbackForm from './components/Customer/FeedbackForm';
import LandingPage from './components/Landing/LandingPage';
import { UIProvider } from './components/Common/UIProvider';
import { useUI } from './components/Common/UIContext';
import { apiRequest, clearAuthSession, getAuthToken, getStoredUser, setAuthSession } from './utils/api';

const MANAGEMENT_VIEWS = [
  'dashboard',
  'pos',
  'daily-sales',
  'weekly-report',
  'monthly-report',
  'purchases',
  'expenses',
  'menu',
  'reports',
  'users',
  'feedback-hub'
];

const AppContent = () => {
  const { notify, confirmAction } = useUI();
  const [activeView, setActiveView] = useState(() => {
    const hash = window.location.hash.replace('#/', '');
    return hash || 'dashboard';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [user, setUser] = useState(() => getStoredUser());
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAuthToken()));
  const [authChecking, setAuthChecking] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Settings Modal (Change Password)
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
      notify.warning('Your session expired. Please log in again.');
    };
    window.addEventListener('mr-shakers-unauthorized', onUnauthorized);
    return () => window.removeEventListener('mr-shakers-unauthorized', onUnauthorized);
  }, [notify]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#/', '');
      if (hash) setActiveView(hash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    window.location.hash = `#/${activeView}`;
  }, [activeView]);

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    setIsAuthenticated(true);
    if (!MANAGEMENT_VIEWS.includes(activeView)) {
      setActiveView('dashboard');
    }
    notify.success(`Welcome back, ${loggedInUser?.full_name || loggedInUser?.username}!`);
  };

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: 'Sign Out?',
      message: 'End your current portal session?',
      confirmLabel: 'Sign Out'
    });
    if (!ok) return;
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    clearAuthSession();
    setIsAuthenticated(false);
    setUser(null);
    notify.info('Signed out safely.');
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

  const menuSections = [
    {
      heading: 'Operations',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: PieChart },
        { id: 'pos', label: 'POS Terminal', icon: ShoppingCart },
        { id: 'menu', label: 'Item Master', icon: Box },
        { id: 'purchases', label: 'Stock Purchases', icon: ShoppingBag },
        { id: 'expenses', label: 'Expenses', icon: Receipt }
      ]
    },
    {
      heading: 'Reports & History',
      items: [
        { id: 'daily-sales', label: 'Daily Sales', icon: CalendarDays },
        { id: 'weekly-report', label: 'Weekly Report', icon: CalendarRange },
        { id: 'monthly-report', label: 'Monthly Report', icon: BarChart2 },
        { id: 'reports', label: 'Report Center', icon: FileText }
      ]
    },
    {
      heading: 'Administration',
      items: [
        { id: 'users', label: 'User Management', icon: ShieldCheck },
        { id: 'feedback-hub', label: 'Feedback Hub', icon: MessageSquareHeart }
      ]
    }
  ];

  // Public Views
  if (activeView === 'landing') {
    return (
      <LandingPage
        onAdminLogin={() => setActiveView('dashboard')}
        onFeedback={() => setActiveView('feedback')}
      />
    );
  }

  if (activeView === 'feedback') {
    return (
      <FeedbackForm
        onCancel={() => setActiveView(isAuthenticated ? 'feedback-hub' : 'landing')}
        onSubmitted={() => setActiveView(isAuthenticated ? 'feedback-hub' : 'landing')}
      />
    );
  }

  if (authChecking) {
    return (
      <div className="h-screen w-full bg-black flex items-center justify-center">
        <p className="text-[10px] font-black uppercase tracking-[0.7em] text-gold-vibrant animate-pulse">
          Verifying Session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login onLogin={handleLoginSuccess} onBack={() => setActiveView('landing')} />;
  }

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return <Dashboard onNavigate={setActiveView} />;
      case 'pos':
        return <POSTerminal />;
      case 'daily-sales':
        return <DailySalesHistory onJumpToPOS={() => setActiveView('pos')} />;
      case 'weekly-report':
        return <WeeklyReport />;
      case 'monthly-report':
        return <MonthlyReport />;
      case 'purchases':
        return <PurchasesExpenses defaultTab="purchases" />;
      case 'expenses':
        return <PurchasesExpenses defaultTab="expenses" />;
      case 'menu':
        return <MenuManagement />;
      case 'reports':
        return <ReportsCenter />;
      case 'users':
        return <UserManagement currentUser={user} />;
      case 'feedback-hub':
        return <FeedbackHub onOpenCustomerForm={() => setActiveView('feedback')} />;
      default:
        return <Dashboard onNavigate={setActiveView} />;
    }
  };

  return (
    <div className="flex h-screen bg-black overflow-hidden font-sans selection:bg-gold-vibrant/30">
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-gold-vibrant/5 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-gold-vibrant/5 blur-[120px] rounded-full" />
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          isSidebarOpen ? 'w-72' : 'w-24'
        } bg-black/40 backdrop-blur-3xl border-r border-white/5 transition-all duration-500 flex flex-col z-30 relative shadow-2xl overflow-hidden shrink-0`}
      >
        <div className="p-7 pb-4 relative">
          <div className="flex items-center gap-4">
            <div
              onClick={() => setActiveView('landing')}
              title="View Customer Landing Page"
              className="w-12 h-12 bg-gold-vibrant rounded-2xl flex items-center justify-center text-black shadow-[0_0_30px_rgba(238,193,112,0.4)] gold-glow cursor-pointer hover:scale-105 transition-transform shrink-0"
            >
              <span className="font-serif font-black text-2xl italic tracking-tighter">MS</span>
            </div>
            {isSidebarOpen && (
              <div className="flex flex-col">
                <h1 className="text-white font-serif font-black italic text-2xl tracking-tighter leading-none">
                  Shakers
                </h1>
                <span className="text-[8px] text-white/35 font-black uppercase tracking-[0.5em] mt-1.5 italic">
                  Operations
                </span>
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 px-4 py-2 space-y-5 overflow-y-auto scrollbar-hide">
          {menuSections.map((section) => (
            <div key={section.heading} className="space-y-1.5">
              {isSidebarOpen && (
                <p className="text-[9px] font-black text-white/20 uppercase tracking-[0.35em] px-3 mb-2">
                  {section.heading}
                </p>
              )}
              {section.items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  title={!isSidebarOpen ? item.label : undefined}
                  className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all duration-300 group relative ${
                    activeView === item.id
                      ? 'bg-gold-vibrant text-black shadow-[0_10px_25px_rgba(238,193,112,0.2)] gold-glow'
                      : 'text-white/45 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <item.icon size={17} className={activeView === item.id ? 'stroke-[2.5px]' : 'opacity-70'} />
                  {isSidebarOpen && (
                    <span className="text-[10px] font-black uppercase tracking-[0.18em] italic text-left">
                      {item.label}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="p-5 border-t border-white/5 bg-black/20 relative z-10">
          <div
            className={`flex items-center gap-3 p-3 rounded-2xl bg-white/[0.02] border border-white/5 ${
              !isSidebarOpen && 'justify-center'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
              <Users size={16} className="text-gold-vibrant" />
            </div>
            {isSidebarOpen && (
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-[11px] text-white font-black truncate uppercase tracking-tight">
                  {user?.full_name || user?.username || 'Manager'}
                </span>
                <p className="text-[8px] text-gold-vibrant/70 font-black uppercase tracking-widest truncate">
                  {user?.role || 'manager'}
                </p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 mt-3">
            <button
              onClick={() => setSettingsOpen(true)}
              title="Change Password"
              className="h-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-white/40 hover:text-gold-vibrant hover:bg-gold-vibrant/10 transition-all"
            >
              <Settings size={15} />
            </button>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="h-10 rounded-xl bg-red-500/5 border border-red-500/15 flex items-center justify-center text-red-400/70 hover:text-white hover:bg-red-500 transition-all"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 relative flex flex-col overflow-hidden">
        <header className="h-20 bg-black/40 backdrop-blur-2xl border-b border-white/5 flex justify-between items-center px-8 md:px-12 z-20 shrink-0">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-all"
            >
              {isSidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <span className="text-[8px] font-black text-gold/50 uppercase tracking-[0.45em] block">
                Active Hub
              </span>
              <h2 className="text-2xl capitalize text-white font-bold tracking-tight leading-none">
                {activeView.replace(/-/g, ' ')}
              </h2>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-8">
            <div className="text-right">
              <p className="text-[8px] font-black text-white/30 uppercase tracking-[0.4em] mb-1">
                Operating Location
              </p>
              <p className="font-bold text-white text-sm leading-none">Downtown Branch #01</p>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="text-right">
              <p className="text-[8px] font-black text-gold-vibrant uppercase tracking-[0.4em] mb-1">
                Live Session
              </p>
              <p className="text-[10px] text-white/50 font-black uppercase tracking-widest">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} •{' '}
                {currentTime.toLocaleDateString([], { month: 'short', day: '2-digit' }).toUpperCase()}
              </p>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 md:p-12 relative z-10 scrollbar-hide">{renderView()}</div>
      </main>

      {/* Account Password Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSettingsOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-md bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 shadow-2xl space-y-6"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-2xl font-serif font-black italic text-white uppercase">Portal Security</h3>
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-4">
                <h4 className="text-xs font-black uppercase tracking-widest text-gold-vibrant flex items-center gap-2">
                  <KeyRound size={14} /> Change My Password
                </h4>
                <input
                  type="password"
                  placeholder="Current Password"
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                />
                <input
                  type="password"
                  placeholder="New Password (min 6 characters)"
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                />
                <input
                  type="password"
                  placeholder="Confirm New Password"
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="w-full py-3.5 rounded-xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest"
                >
                  {pwSaving ? 'Updating...' : 'Update Password'}
                </button>
              </form>

              {user?.role === 'manager' && (
                <button
                  onClick={() => {
                    setSettingsOpen(false);
                    setActiveView('users');
                  }}
                  className="w-full py-3 rounded-xl bg-white/5 border border-white/10 text-white/75 hover:text-gold-vibrant text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2"
                >
                  <ShieldCheck size={14} /> Open User Management
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const App = () => (
  <UIProvider>
    <AppContent />
  </UIProvider>
);

export default App;
