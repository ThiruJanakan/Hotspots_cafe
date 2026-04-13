import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, DollarSign, Activity, MessageSquare, TrendingUp, Package, BarChart3, X } from 'lucide-react';

const Dashboard = () => {
  const [summary, setSummary] = useState({ totalRevenue: 0, totalOrders: 0 });
  const [categoryVelocity, setCategoryVelocity] = useState([]);
  const [productVelocity, setProductVelocity] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalItems, setModalItems] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const [summaryRes, categoryRes, productRes, ordersRes] = await Promise.all([
          fetch('http://localhost:5000/api/analytics/summary'),
          fetch('http://localhost:5000/api/analytics/velocity'),
          fetch('http://localhost:5000/api/analytics/product-velocity'),
          fetch('http://localhost:5000/api/orders')
        ]);

        const summaryData = await summaryRes.json();
        const categoryData = await categoryRes.json();
        const productData = await productRes.json();
        const ordersData = await ordersRes.json();

        setSummary(summaryData);
        setCategoryVelocity(categoryData);
        setProductVelocity(productData);
        setOrders(ordersData);
      } catch (error) {
        console.error('Failed to fetch analytics:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 30000);
    return () => clearInterval(interval);
  }, []);

  const viewOrderDetails = async (order) => {
    setSelectedOrder(order);
    setIsModalOpen(true);
    setModalItems([]);
    try {
      const res = await fetch(`http://localhost:5000/api/orders/${order.id}/items`);
      const data = await res.json();
      setModalItems(data);
    } catch (err) {
      console.error('Error fetching items:', err);
    }
  };

  const stats = [
    { 
      label: 'TOTAL REVENUE', 
      value: `Rs. ${Number(summary.totalRevenue || 0).toLocaleString()}`, 
      change: '+12.5%', 
      icon: <DollarSign size={20} />
    },
    { 
      label: 'TOTAL ORDERS', 
      value: summary.totalOrders || 0, 
      change: '+8.2%', 
      icon: <Activity size={20} />
    }
  ];

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="text-[10px] font-black text-gold-vibrant animate-pulse uppercase tracking-[1em]">Synchronizing Vault...</div>
    </div>
  );

  const maxCategoryCount = Math.max(...categoryVelocity.map(v => v.count), 1);

  return (
    <div className="space-y-10 pb-20 max-w-[1600px] mx-auto px-4">
      {/* Header Intel */}
      <div className="flex justify-between items-center bg-white/5 p-8 rounded-[40px] border border-white/10 backdrop-blur-md">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gold-vibrant/10 rounded-lg border border-gold-vibrant/20">
              <Activity className="text-gold-vibrant" size={18} />
            </div>
            <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.5em]">Live Dynamics</span>
          </div>
          <h1 className="text-5xl font-serif font-black italic text-white tracking-tighter leading-none uppercase">Vault Intel.</h1>
          <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Real-time Performance Metrics • Level 4 Access</p>
        </div>
        
        <div className="flex gap-4">
          <button className="px-5 py-3 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black text-white/40 uppercase tracking-widest hover:bg-white/10 transition-all">Export Audit</button>
          <button className="px-5 py-3 bg-gold-vibrant text-black rounded-2xl text-[10px] font-black uppercase tracking-widest gold-glow">Sync Hub</button>
        </div>
      </div>

      {/* Primary Stats */}
      <div className="grid grid-cols-2 gap-6">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="glass-card p-8 rounded-[40px] border border-white/5 relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-6 text-white/5 group-hover:text-gold-vibrant/10 transition-colors">
              {stat.icon}
            </div>
            <div className="space-y-4 relative z-10">
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-black text-white/30 tracking-[0.4em] uppercase">{stat.label}</span>
                <span className="px-2 py-1 bg-green-500/10 text-green-500 text-[8px] font-black rounded-lg border border-green-500/20">{stat.change}</span>
              </div>
              <p className="text-5xl font-serif font-black italic text-white tracking-tighter leading-none">
                {stat.value}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8">
        {/* Selection Velocity (Custom CSS Chart) */}
        <div className="glass-card p-10 rounded-[50px] border border-white/5 relative overflow-hidden">
          <div className="flex justify-between items-center mb-10">
            <div className="space-y-2">
              <h2 className="text-2xl font-serif font-black italic text-white tracking-tighter uppercase flex items-center gap-3">
                <BarChart3 className="text-gold-vibrant" size={20} />
                Selection Velocity
              </h2>
              <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">High-Volume Distribution (Category Level)</p>
            </div>
          </div>
          
          <div className="h-[300px] w-full mt-6 flex items-end gap-4 px-2">
            {categoryVelocity.map((item, index) => (
              <div key={item.category} className="flex-1 flex flex-col items-center gap-4 group">
                <div className="relative w-full flex flex-col items-center justify-end h-[200px]">
                  <motion.div 
                    initial={{ height: 0 }}
                    animate={{ height: `${(item.count / maxCategoryCount) * 100}%` }}
                    className={`w-full rounded-xl relative gold-glow transition-all duration-500 ${index % 2 === 0 ? 'bg-gold-vibrant' : 'bg-[#8B7347]'}`}
                  >
                    <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-black border border-white/10 px-3 py-1 rounded-lg pointer-events-none z-20">
                      <span className="text-gold-vibrant font-black text-[10px] whitespace-nowrap">{item.count} Sales</span>
                    </div>
                  </motion.div>
                </div>
                <span className="text-[9px] font-black text-white/30 uppercase tracking-[0.1em] text-center w-full truncate italic group-hover:text-white/60 transition-colors">
                  {item.category}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Product Intelligence Table */}
        <div className="glass-card p-10 rounded-[50px] border border-white/5 bg-black/40 backdrop-blur-xl">
          <div className="flex justify-between items-center mb-8">
            <div className="space-y-2">
              <h2 className="text-2xl font-serif font-black italic text-white tracking-tighter uppercase flex items-center gap-3">
                <Package className="text-gold-vibrant" size={20} />
                Product Intelligence
              </h2>
              <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">Per-Product Performance Audit</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="px-3 py-1 bg-gold-vibrant/10 border border-gold-vibrant/20 rounded-lg">
                <span className="text-[9px] font-black text-gold-vibrant uppercase tracking-widest">{productVelocity.length} Products Active</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">Product Asset</th>
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">Category</th>
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em] text-center">Units Sold</th>
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em] text-right">Revenue Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {productVelocity.map((product, i) => (
                  <motion.tr 
                    key={product.name}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="group hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/20 group-hover:text-gold-vibrant group-hover:border-gold-vibrant/30 transition-all">
                          <Package size={14} />
                        </div>
                        <span className="text-xs font-bold text-white group-hover:text-gold-vibrant transition-colors">{product.name}</span>
                      </div>
                    </td>
                    <td className="py-5">
                      <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">{product.category}</span>
                    </td>
                    <td className="py-5 text-center">
                      <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-black text-white/60">
                        {product.units_sold}
                      </span>
                    </td>
                    <td className="py-5 text-right">
                      <span className="text-xs font-black text-white/80 tabular-nums">Rs. {Number(product.revenue).toLocaleString()}</span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Order History Logs */}
        <div className="glass-card p-10 rounded-[50px] border border-white/5 bg-black/40 backdrop-blur-xl">
          <div className="flex justify-between items-center mb-8">
            <div className="space-y-2">
              <h2 className="text-2xl font-serif font-black italic text-white tracking-tighter uppercase flex items-center gap-3">
                <Activity className="text-gold-vibrant" size={20} />
                Order Logs
              </h2>
              <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">Live Transactional Archive</p>
            </div>
            <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg">
              <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">{orders.length} Entries Fetched</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">Trace ID</th>
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">Timestamp</th>
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em] text-center">Status</th>
                  <th className="pb-6 text-[10px] font-black text-white/20 uppercase tracking-[0.3em] text-right">Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.map((order, i) => (
                  <motion.tr 
                    key={order.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => viewOrderDetails(order)}
                    className="group hover:bg-white/[0.04] transition-all cursor-pointer border-l-2 border-transparent hover:border-gold-vibrant"
                  >
                    <td className="py-5">
                      <span className="text-xs font-black text-gold-vibrant tracking-tighter">#ORD-{String(order.id).padStart(3, '0')}</span>
                    </td>
                    <td className="py-5">
                      <span className="text-[10px] font-bold text-white/60 uppercase tracking-wider">
                        {new Date(order.created_at).toLocaleString('en-US', { 
                          month: 'short', 
                          day: 'numeric', 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </span>
                    </td>
                    <td className="py-5 text-center">
                      <span className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest border ${
                        order.status === 'completed' 
                          ? 'bg-green-500/10 text-green-500 border-green-500/20' 
                          : 'bg-gold-vibrant/10 text-gold-vibrant border-gold-vibrant/20'
                      }`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="py-5 text-right font-serif italic text-white font-black text-sm">
                      Rs. {Number(order.total_price).toFixed(0)}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      <AnimatePresence>
        {isModalOpen && selectedOrder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 sm:p-10">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-2xl"
            />
            
            <motion.div 
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="relative w-full max-w-2xl bg-[#0C0C0C] border border-white/10 rounded-[40px] overflow-hidden shadow-[0_50px_100px_rgba(0,0,0,0.8)] flex flex-col max-h-[85vh]"
            >
              {/* Modal Glow */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-gold-vibrant/5 blur-[100px] rounded-full -mr-20 -mt-20" />
              
              <div className="p-10 pb-8 border-b border-white/5 flex justify-between items-center relative z-10 shrink-0">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black text-gold-vibrant uppercase tracking-[0.5em]">Transaction Audit</span>
                    <span className="px-2 py-0.5 bg-gold-vibrant/10 text-gold-vibrant text-[8px] font-black rounded-full border border-gold-vibrant/20 uppercase">
                      #ORD-{String(selectedOrder.id).padStart(3, '0')}
                    </span>
                  </div>
                  <h3 className="text-3xl font-serif font-black italic text-white tracking-tighter uppercase leading-none">
                    {new Date(selectedOrder.created_at).toLocaleString('en-US', { 
                      month: 'long', 
                      day: 'numeric', 
                      hour: '2-digit', 
                      minute: '2-digit' 
                    })}
                  </h3>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-10 scrollbar-hide relative z-10">
                <div className="space-y-6">
                  {modalItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-4 opacity-20">
                      <div className="w-12 h-12 border-2 border-gold-vibrant border-t-transparent rounded-full animate-spin" />
                      <span className="text-[10px] font-black uppercase tracking-[0.4em]">Decrypting Assets...</span>
                    </div>
                  ) : (
                    modalItems.map((item, idx) => (
                      <motion.div 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        key={idx} 
                        className="flex justify-between items-center bg-white/[0.02] p-6 rounded-3xl border border-white/5 group hover:bg-white/[0.04] hover:border-gold-vibrant/20 transition-all"
                      >
                        <div className="flex items-center gap-6">
                          <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-gold-vibrant/40 font-black text-xs border border-white/5 group-hover:bg-gold-vibrant/10 group-hover:text-gold-vibrant transition-all">
                            {idx + 1}
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-sm font-bold text-white uppercase tracking-tight">{item.name}</span>
                            <span className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">Qty: {item.quantity} × Rs. {Number(item.unit_price).toFixed(0)}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black text-gold-vibrant tabular-nums">Rs. {(item.quantity * item.unit_price).toFixed(0)}</span>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>

              <div className="p-12 bg-white/[0.02] border-t border-white/5 shrink-0 relative z-10">
                <div className="flex justify-between items-end">
                  <div className="space-y-2">
                    <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.5em]">Total Settlement</span>
                    <p className="text-5xl font-serif font-black italic text-white tracking-tighter leading-none">Rs. {Number(selectedOrder.total_price).toFixed(0)}</p>
                  </div>
                  <div className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border ${
                    selectedOrder.status === 'completed' 
                      ? 'bg-green-500/10 text-green-500 border-green-500/20' 
                      : 'bg-gold-vibrant/10 text-gold-vibrant border-gold-vibrant/20'
                  }`}>
                    {selectedOrder.status}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
