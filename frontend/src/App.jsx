import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Menu as MenuIcon, 
  ShoppingCart, 
  Settings, 
  LogOut, 
  PieChart, 
  Users, 
  Box, 
  TrendingUp,
  X,
  Menu
} from 'lucide-react';
import Dashboard from './components/Admin/Dashboard';
import MenuManagement from './components/Admin/MenuManagement';
import POSTerminal from './components/POS/POSTerminal';
import Login from './components/Auth/Login';
import FeedbackForm from './components/Customer/FeedbackForm';
import LandingPage from './components/Landing/LandingPage';

const App = () => {
  const [activeView, setActiveView] = useState(() => {
    const hash = window.location.hash.replace('#/', '');
    return hash || 'dashboard';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('isAdminAuthenticated') === 'true';
  });
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#/', '');
      if (hash) setActiveView(hash);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Sync activeView with URL on change
  useEffect(() => {
    window.location.hash = `#/${activeView}`;
  }, [activeView]);

  const handleLogout = () => {
    localStorage.removeItem('isAdminAuthenticated');
    setIsAuthenticated(false);
  };

  const menuItems = [
    { id: 'dashboard', label: 'Analytics', icon: PieChart },
    { id: 'menu', label: 'Menu Master', icon: Box },
    { id: 'pos', label: 'Pos Terminal', icon: ShoppingCart },
    { id: 'feedback', label: 'Feedback Hub', icon: Users },
  ];

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return isAuthenticated ? <Dashboard /> : <Login onLogin={() => setIsAuthenticated(true)} onBack={() => setActiveView('landing')} />;
      case 'menu':
        return isAuthenticated ? <MenuManagement /> : <Login onLogin={() => setIsAuthenticated(true)} onBack={() => setActiveView('landing')} />;
      case 'pos':
        return isAuthenticated ? <POSTerminal /> : <Login onLogin={() => setIsAuthenticated(true)} onBack={() => setActiveView('landing')} />;
      case 'landing':
        return <LandingPage onEnter={() => setActiveView('dashboard')} />;
      case 'feedback':
        return <FeedbackForm onCancel={() => setActiveView('landing')} />;
      default:
        return <LandingPage onEnter={() => setActiveView('dashboard')} />;
    }
  };

  const isManagementView = ['dashboard', 'menu', 'pos'].includes(activeView);

  if (activeView === 'landing') return <LandingPage onEnter={() => setActiveView('dashboard')} />;
  if (activeView === 'feedback') return <FeedbackForm onCancel={() => setActiveView('landing')} />;

  return (
    <div className="flex h-screen bg-black overflow-hidden font-sans selection:bg-gold-vibrant/30">
      {/* Dynamic Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-gold-vibrant/5 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-gold-vibrant/5 blur-[120px] rounded-full animate-pulse-slow" />
      </div>

      {/* Sidebar - Only for Management */}
      {isManagementView && (
        <aside className={`${isSidebarOpen ? 'w-80' : 'w-24'} bg-black/40 backdrop-blur-3xl border-r border-white/5 transition-all duration-700 flex flex-col z-30 relative shadow-2xl overflow-hidden`}>
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-gold-vibrant/5 to-transparent pointer-events-none" />
          
          <div className="p-10 mb-12 relative">
            <div className="flex items-center gap-5">
              <div className="w-12 h-12 bg-gold-vibrant rounded-2xl flex items-center justify-center text-black shadow-[0_0_30px_rgba(238,193,112,0.4)] gold-glow group cursor-pointer hover:scale-110 transition-transform duration-500">
                <span className="font-serif font-black text-2xl italic tracking-tighter">MS</span>
              </div>
              {isSidebarOpen && (
                <div className="flex flex-col">
                  <h1 className="text-white font-serif font-black italic text-2xl tracking-tighter leading-none">Shakers</h1>
                  <span className="text-[8px] text-white/30 font-black uppercase tracking-[0.6em] mt-2 italic">Operations</span>
                </div>
              )}
            </div>
          </div>

          <nav className="flex-1 px-6 space-y-4">
            <p className={`text-[9px] font-black text-white/10 uppercase tracking-[0.4em] mb-8 ml-4 ${!isSidebarOpen && 'hidden'}`}>Terminal • Master</p>
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-5 p-5 rounded-[22px] transition-all duration-500 group relative ${
                  activeView === item.id 
                    ? 'bg-gold-vibrant text-black shadow-[0_15px_40px_rgba(238,193,112,0.2)] gold-glow' 
                    : 'text-white/40 hover:text-white hover:bg-white/5'
                }`}
              >
                <item.icon size={20} className={activeView === item.id ? 'stroke-[3px]' : 'opacity-60'} />
                {isSidebarOpen && <span className="text-[10px] font-black uppercase tracking-[0.4em] italic">{item.label}</span>}
                {activeView === item.id && (
                  <div className="absolute right-4 w-1.5 h-1.5 rounded-full bg-black shadow-inner" />
                )}
              </button>
            ))}
          </nav>

          <div className="p-8 border-t border-white/5 bg-black/20 relative z-10">
            <div className={`flex items-center gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5 group hover:border-gold-vibrant/20 transition-all ${!isSidebarOpen && 'justify-center overflow-hidden'}`}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-white/10 to-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <Users size={18} className="text-white/40 group-hover:text-gold-vibrant transition-colors" />
              </div>
              {isSidebarOpen && (
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-[10px] text-white font-black truncate uppercase tracking-tighter">John Cashier</span>
                  <p className="text-[7px] text-white/20 font-black uppercase tracking-widest truncate">Operations Manager</p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-6">
              <button className="h-12 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-white/20 hover:text-gold-vibrant hover:bg-gold-vibrant/10 transition-all"><Settings size={18} /></button>
              <button 
                onClick={handleLogout}
                className="h-12 rounded-xl bg-red-500/5 border border-red-500/10 flex items-center justify-center text-red-500/40 hover:text-white hover:bg-red-500 transition-all"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Main Content */}
      <main className="flex-1 relative flex flex-col overflow-hidden">
        {/* Top Header - Only for Management */}
        {isManagementView && (
          <header className="h-24 bg-black/40 backdrop-blur-2xl border-b border-white/5 flex justify-between items-center px-16 z-20 shrink-0 shadow-[0_10px_40px_rgba(0,0,0,0.3)] relative">
            <div className="flex items-center gap-8">
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
              >
                {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-gold/40 uppercase tracking-[0.5em] mb-1">Active Hub</span>
                <h2 className="text-3xl capitalize text-white font-bold tracking-tight leading-none">{activeView.replace('-', ' ')}</h2>
              </div>
            </div>
            <div className="flex items-center gap-12">
              <div className="text-right flex flex-col items-end">
                <p className="text-[8px] font-black text-white/20 uppercase tracking-[0.5em] mb-2 leading-none">Operating Location</p>
                <p className="font-bold text-white text-xl leading-none tracking-tight">Downtown Branch #01</p>
              </div>
              <div className="h-10 w-px bg-white/10" />
              <div className="flex flex-col items-end">
                <p className="text-[8px] font-black text-gold-vibrant uppercase tracking-[0.5em] mb-2 leading-none animate-pulse">Live Session</p>
                <p className="text-[10px] text-white/40 font-black uppercase tracking-widest leading-none">
                  {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {currentTime.toLocaleDateString([], { month: 'short', day: '2-digit' }).toUpperCase()}
                </p>
              </div>
            </div>
          </header>
        )}

        <div className="flex-1 overflow-y-auto p-16 relative z-10 scrollbar-hide">
          {renderView()}
        </div>
      </main>
    </div>
  );
};

export default App;
