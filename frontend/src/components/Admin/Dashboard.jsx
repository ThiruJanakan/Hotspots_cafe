import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  DollarSign,
  Activity,
  TrendingUp,
  Package,
  BarChart3,
  X,
  Download,
  RefreshCw,
  Receipt,
  AlertTriangle,
  ArrowUpRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const Dashboard = ({ onNavigate }) => {
  const { notify } = useUI();
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    totalExpenses: 0,
    netProfit: 0,
    todayRevenue: 0,
    todayOrders: 0,
    thisMonthRevenue: 0,
    thisMonthProfit: 0,
    lowStockCount: 0,
    lowStockItems: []
  });
  const [categoryVelocity, setCategoryVelocity] = useState([]);
  const [productVelocity, setProductVelocity] = useState([]);
  const [dailyTrend, setDailyTrend] = useState([]);
  const [orders, setOrders] = useState([]);
  const [socialIntel, setSocialIntel] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalItems, setModalItems] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const fetchAnalytics = useCallback(async (isManual = false) => {
    if (isManual) setSyncing(true);
    try {
      const [summaryData, categoryData, productData, ordersData, socialData, dailyHistoryData] = await Promise.all([
        apiRequest('/analytics/summary'),
        apiRequest('/analytics/velocity'),
        apiRequest('/analytics/product-velocity'),
        apiRequest('/orders?limit=15'),
        apiRequest('/analytics/social'),
        apiRequest('/orders/daily-history')
      ]);

      setSummary(summaryData || {});
      setCategoryVelocity(Array.isArray(categoryData) ? categoryData : []);
      setProductVelocity(Array.isArray(productData) ? productData : []);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setSocialIntel(Array.isArray(socialData) ? socialData : []);

      const days = Array.isArray(dailyHistoryData?.days) ? dailyHistoryData.days : [];
      setDailyTrend(
        [...days]
          .slice(0, 14)
          .reverse()
          .map((d) => ({
            date: d.date.slice(5),
            sales: Number(d.net_sales) || 0,
            costs: Number((d.purchase_cost || 0) + (d.operating_expense || 0))
          }))
      );

      if (isManual) notify.success('Dashboard metrics synchronized.');
    } catch (error) {
      if (isManual) notify.error(error.message || 'Failed to refresh metrics.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchAnalytics(false);
    const interval = setInterval(() => fetchAnalytics(false), 30000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  const viewOrderDetails = async (order) => {
    setSelectedOrder(order);
    setIsModalOpen(true);
    setModalItems([]);
    try {
      const data = await apiRequest(`/orders/${order.id}/items`);
      setModalItems(Array.isArray(data) ? data : []);
    } catch (err) {
      notify.error(err.message || 'Failed to load order items.');
    }
  };

  const downloadProductIntelligencePDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.setTextColor(184, 150, 87);
    doc.text('MR. SHAKERS', 14, 20);
    doc.setFontSize(14);
    doc.setTextColor(100);
    doc.text('PRODUCT INTELLIGENCE AUDIT', 14, 30);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 38);

    const tableData = productVelocity.map((p) => [
      p.name,
      p.category,
      formatCurrency(p.price, 0),
      p.units_sold,
      formatCurrency(p.revenue, 0)
    ]);

    autoTable(doc, {
      startY: 45,
      head: [['Product Asset', 'Category', 'Price', 'Units Sold', 'Revenue Impact']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0], fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 4 },
      columnStyles: { 3: { halign: 'center' }, 4: { halign: 'right' } }
    });

    doc.save(`mr-shakers-product-intel-${getTodayDateStr()}.pdf`);
  };

  const downloadOrderLogsPDF = async () => {
    setDownloading(true);
    try {
      const detailedOrders = await apiRequest('/orders/detailed');
      const doc = new jsPDF();
      doc.setFontSize(22);
      doc.setTextColor(184, 150, 87);
      doc.text('MR. SHAKERS', 14, 20);
      doc.setFontSize(14);
      doc.setTextColor(100);
      doc.text('LIVE TRANSACTIONAL ARCHIVE (FULL AUDIT)', 14, 30);
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 38);

      const tableData = [];
      detailedOrders.forEach((order) => {
        tableData.push([
          {
            content: `ORDER #ORD-${String(order.id).padStart(3, '0')}`,
            styles: { fontStyle: 'bold', fillColor: [245, 245, 245] }
          },
          {
            content: order.order_date || new Date(order.created_at).toLocaleString(),
            styles: { fillColor: [245, 245, 245] }
          },
          {
            content: `Total: ${formatCurrency(order.total_price, 0)}`,
            colSpan: 2,
            styles: { fontStyle: 'bold', halign: 'right', fillColor: [245, 245, 245] }
          }
        ]);

        order.items.forEach((item) => {
          tableData.push([
            `  • ${item.name}`,
            { content: item.quantity, styles: { halign: 'center' } },
            { content: formatCurrency(item.unit_price, 0), styles: { halign: 'right' } },
            { content: formatCurrency(item.quantity * item.unit_price, 0), styles: { halign: 'right' } }
          ]);
        });
      });

      autoTable(doc, {
        startY: 45,
        body: tableData,
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 3 }
      });

      doc.save(`mr-shakers-order-logs-full-${getTodayDateStr()}.pdf`);
    } catch (error) {
      notify.error(error.message || 'Failed to generate audit PDF.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-32">
        <div className="text-[10px] font-black text-gold-vibrant animate-pulse uppercase tracking-[0.8em]">
          Synchronizing Vault...
        </div>
      </div>
    );
  }

  const maxCategoryCount = Math.max(...categoryVelocity.map((v) => v.count), 1);

  const stats = [
    {
      label: 'TOTAL REVENUE',
      value: formatCurrency(summary.totalRevenue || 0, 0),
      sub: `Today: ${formatCurrency(summary.todayRevenue || 0, 0)} • Month: ${formatCurrency(summary.thisMonthRevenue || 0, 0)}`,
      icon: <DollarSign size={20} />,
      color: 'text-white'
    },
    {
      label: 'TOTAL ORDERS',
      value: summary.totalOrders || 0,
      sub: `Today: ${summary.todayOrders || 0} • Month: ${summary.thisMonthOrders || 0}`,
      icon: <Activity size={20} />,
      color: 'text-white'
    },
    {
      label: 'TOTAL EXPENSES',
      value: formatCurrency(summary.totalExpenses || 0, 0),
      sub: `Stock: ${formatCurrency(summary.totalPurchases || 0, 0)} • OpEx: ${formatCurrency(summary.totalOperatingExpenses || 0, 0)}`,
      icon: <Receipt size={20} />,
      color: 'text-red-400'
    },
    {
      label: 'NET PROFIT',
      value: formatCurrency(summary.netProfit || 0, 0),
      sub: `This Month P&L: ${formatCurrency(summary.thisMonthProfit || 0, 0)}`,
      icon: <TrendingUp size={20} />,
      color: (summary.netProfit || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
    }
  ];

  const quickShortcuts = [
    { id: 'pos', label: 'New Sale (POS)' },
    { id: 'daily-sales', label: 'Daily Sales' },
    { id: 'weekly-report', label: 'Weekly Report' },
    { id: 'monthly-report', label: 'Monthly P&L' },
    { id: 'purchases', label: 'Stock Purchases' },
    { id: 'expenses', label: 'Expenses' },
    { id: 'menu', label: 'Item Master' },
    { id: 'reports', label: 'Report Center' }
  ];

  return (
    <div className="space-y-8 pb-20 max-w-[1600px] mx-auto">
      {/* Header Intel */}
      <div className="flex flex-wrap justify-between items-center gap-6 bg-white/5 p-8 rounded-[36px] border border-white/10 backdrop-blur-md">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gold-vibrant/10 rounded-lg border border-gold-vibrant/20">
              <Activity className="text-gold-vibrant" size={18} />
            </div>
            <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.5em]">Executive Overview</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-serif font-black italic text-white tracking-tighter leading-none uppercase">
            Vault Intel.
          </h1>
          <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">
            Real-time Sales, Stock, Expenses & Profit Intelligence
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={downloadOrderLogsPDF}
            disabled={downloading}
            className="px-5 py-3 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black text-white/70 uppercase tracking-widest hover:bg-white/10 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <Download size={14} /> {downloading ? 'Generating...' : 'Export Audit'}
          </button>
          <button
            onClick={() => fetchAnalytics(true)}
            disabled={syncing}
            className="px-5 py-3 bg-gold-vibrant text-black rounded-2xl text-[10px] font-black uppercase tracking-widest gold-glow flex items-center gap-2 disabled:opacity-60"
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /> Sync Hub
          </button>
        </div>
      </div>

      {/* Quick Action Shortcuts */}
      {onNavigate && (
        <div className="flex flex-wrap gap-2.5">
          {quickShortcuts.map((s) => (
            <button
              key={s.id}
              onClick={() => onNavigate(s.id)}
              className="px-4 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-[10px] font-black uppercase tracking-wider text-white/60 hover:text-gold-vibrant hover:border-gold-vibrant/40 transition-all flex items-center gap-1.5"
            >
              {s.label} <ArrowUpRight size={12} />
            </button>
          ))}
        </div>
      )}

      {/* Low Stock Banner */}
      {summary.lowStockCount > 0 && (
        <div className="glass-card p-5 rounded-[28px] border border-amber-500/30 bg-amber-500/[0.04] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-amber-300 text-xs font-bold">
            <AlertTriangle size={18} />
            <span>
              <strong>{summary.lowStockCount}</strong> item(s) at or below minimum stock level:{' '}
              {(summary.lowStockItems || []).map((i) => `${i.name} (${i.stock_quantity} ${i.unit})`).join(', ')}
            </span>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('purchases')}
              className="px-4 py-2 rounded-xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-wider"
            >
              Restock Now
            </button>
          )}
        </div>
      )}

      {/* Primary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="glass-card p-7 rounded-[32px] border border-white/10 relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-6 text-white/10 group-hover:text-gold-vibrant/30 transition-colors">
              {stat.icon}
            </div>
            <div className="space-y-3 relative z-10">
              <span className="text-[9px] font-black text-white/40 tracking-[0.35em] uppercase block">
                {stat.label}
              </span>
              <p className={`text-3xl md:text-4xl font-serif font-black italic tracking-tight leading-none ${stat.color}`}>
                {stat.value}
              </p>
              <p className="text-[11px] text-white/40 font-semibold">{stat.sub}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Charts Row: Revenue vs Costs Trend + Category Velocity */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="glass-card p-8 rounded-[36px] border border-white/10">
          <div className="mb-6">
            <h2 className="text-xl font-serif font-black italic text-white uppercase flex items-center gap-2">
              <TrendingUp className="text-gold-vibrant" size={18} />
              Recent Sales vs Costs
            </h2>
            <p className="text-[10px] font-black text-white/25 uppercase tracking-[0.3em] mt-1">
              Up to last 14 active days
            </p>
          </div>
          {dailyTrend.length === 0 ? (
            <p className="text-xs text-white/35 py-20 text-center">No daily sales history recorded yet.</p>
          ) : (
            <div className="w-full h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" fontSize={11} />
                  <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0c0c0c',
                      borderColor: 'rgba(238,193,112,0.3)',
                      borderRadius: '14px',
                      fontSize: '12px'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="sales" name="Net Sales (Rs.)" fill="#eec170" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="costs" name="Costs (Rs.)" fill="#ef4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card p-8 rounded-[36px] border border-white/10">
          <div className="mb-6">
            <h2 className="text-xl font-serif font-black italic text-white uppercase flex items-center gap-2">
              <BarChart3 className="text-gold-vibrant" size={18} />
              Selection Velocity
            </h2>
            <p className="text-[10px] font-black text-white/25 uppercase tracking-[0.3em] mt-1">
              Total Units Sold by Category
            </p>
          </div>

          <div className="h-[250px] w-full flex items-end gap-4 px-2">
            {categoryVelocity.map((item, index) => (
              <div key={item.category} className="flex-1 flex flex-col items-center gap-3 group">
                <div className="relative w-full flex flex-col items-center justify-end h-[195px]">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max((item.count / maxCategoryCount) * 100, item.count > 0 ? 6 : 2)}%` }}
                    className={`w-full max-w-[110px] rounded-xl relative gold-glow transition-all duration-500 ${
                      index % 2 === 0 ? 'bg-gold-vibrant' : 'bg-[#8B7347]'
                    }`}
                  >
                    <div className="absolute -top-9 left-1/2 -translate-x-1/2 bg-black border border-white/10 px-2.5 py-1 rounded-lg pointer-events-none">
                      <span className="text-gold-vibrant font-black text-[10px] whitespace-nowrap">
                        {item.count} units
                      </span>
                    </div>
                  </motion.div>
                </div>
                <span className="text-[10px] font-black text-white/45 uppercase tracking-wider text-center w-full truncate italic">
                  {item.category}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Product Intelligence Table */}
      <div className="glass-card p-8 md:p-10 rounded-[40px] border border-white/10 bg-black/40">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-serif font-black italic text-white tracking-tighter uppercase flex items-center gap-3">
              <Package className="text-gold-vibrant" size={20} />
              Product Intelligence
            </h2>
            <p className="text-[10px] font-black text-white/25 uppercase tracking-[0.3em] mt-1">
              Per-Product Performance Audit
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={downloadProductIntelligencePDF}
              className="flex items-center gap-2 px-4 py-2 bg-gold-vibrant/10 border border-gold-vibrant/25 rounded-xl text-[10px] font-black text-gold-vibrant uppercase tracking-widest hover:bg-gold-vibrant/20 transition-all"
            >
              <Download size={12} /> Download Report
            </button>
            <div className="px-3 py-1.5 bg-gold-vibrant/10 border border-gold-vibrant/20 rounded-lg">
              <span className="text-[9px] font-black text-gold-vibrant uppercase tracking-widest">
                {productVelocity.length} Active Items
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">
                <th className="pb-4">Product Asset</th>
                <th className="pb-4">Category</th>
                <th className="pb-4 text-right">Sell Price</th>
                <th className="pb-4 text-center">Units Sold</th>
                <th className="pb-4 text-right">Revenue Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {productVelocity.map((product) => (
                <tr key={product.id || product.name} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-4 font-bold text-white text-xs">{product.name}</td>
                  <td className="py-4 text-[10px] font-black text-white/40 uppercase tracking-widest">
                    {product.category}
                  </td>
                  <td className="py-4 text-right text-xs text-white/70">{formatCurrency(product.price, 0)}</td>
                  <td className="py-4 text-center">
                    <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-black text-white/75">
                      {product.units_sold}
                    </span>
                  </td>
                  <td className="py-4 text-right text-xs font-black text-gold-vibrant">
                    {formatCurrency(product.revenue, 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Order Logs + Guest Feedback */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-2 glass-card p-8 rounded-[40px] border border-white/10 bg-black/40">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-serif font-black italic text-white uppercase">Recent Order Logs</h2>
              <p className="text-[10px] font-black text-white/25 uppercase tracking-[0.3em]">
                Latest 15 Transactions (Click to inspect)
              </p>
            </div>
            <button
              onClick={downloadOrderLogsPDF}
              disabled={downloading}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black text-white/60 uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all"
            >
              <Download size={12} /> {downloading ? 'Preparing...' : 'Full Audit PDF'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-[0.25em]">
                  <th className="pb-4">Trace ID</th>
                  <th className="pb-4">Date & Time</th>
                  <th className="pb-4 text-center">Status</th>
                  <th className="pb-4 text-right">Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => viewOrderDetails(order)}
                    className="hover:bg-white/[0.04] transition-all cursor-pointer"
                  >
                    <td className="py-3.5 text-xs font-black text-gold-vibrant">
                      #ORD-{String(order.id).padStart(3, '0')}
                    </td>
                    <td className="py-3.5 text-[11px] font-semibold text-white/60">
                      {order.order_date} •{' '}
                      {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3.5 text-center">
                      <span
                        className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${
                          order.status === 'cancelled'
                            ? 'bg-red-500/10 text-red-400 border-red-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3.5 text-right font-serif italic text-white font-black text-sm">
                      {formatCurrency(order.total_price, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card p-8 rounded-[40px] border border-white/10 bg-black/40">
          <h2 className="text-2xl font-serif font-black italic text-white uppercase mb-1">Guest Pulse</h2>
          <p className="text-[10px] font-black text-white/25 uppercase tracking-[0.3em] mb-6">
            Recent Customer Feedback
          </p>
          <div className="space-y-4">
            {socialIntel.length === 0 ? (
              <p className="text-xs text-white/35">No feedback received yet.</p>
            ) : (
              socialIntel.map((fb) => (
                <div key={fb.id} className="bg-white/[0.03] border border-white/5 rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-white">{fb.customer_name}</span>
                    <div className="flex items-center gap-1 text-gold-vibrant text-xs font-black">
                      <Star size={12} fill="currentColor" /> {fb.rating}/5
                    </div>
                  </div>
                  <p className="text-[11px] text-white/55 leading-relaxed">
                    {fb.comment || 'No written comment.'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      <AnimatePresence>
        {isModalOpen && selectedOrder && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-2xl"
            />
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="relative w-full max-w-xl bg-[#0C0C0C] border border-white/10 rounded-[36px] overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="p-8 border-b border-white/5 flex justify-between items-center">
                <div>
                  <span className="text-[10px] font-black text-gold-vibrant uppercase tracking-[0.4em]">
                    #ORD-{String(selectedOrder.id).padStart(3, '0')}
                  </span>
                  <h3 className="text-2xl font-serif font-black italic text-white mt-1">
                    {selectedOrder.order_date}
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-3">
                {modalItems.length === 0 ? (
                  <p className="text-center text-xs text-white/40 py-8">Loading items...</p>
                ) : (
                  modalItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center bg-white/[0.03] p-4 rounded-2xl border border-white/5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white uppercase block">{item.name}</span>
                        <span className="text-white/40">
                          Qty: {item.quantity} × {formatCurrency(item.unit_price, 0)}
                        </span>
                      </div>
                      <span className="font-black text-gold-vibrant">
                        {formatCurrency(item.quantity * item.unit_price, 0)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="p-8 bg-white/[0.02] border-t border-white/5 flex justify-between items-center">
                <div>
                  <span className="text-[10px] font-black text-white/35 uppercase tracking-widest block">
                    Total Settlement
                  </span>
                  <p className="text-3xl font-serif font-black italic text-white">
                    {formatCurrency(selectedOrder.total_price, 0)}
                  </p>
                </div>
                <span
                  className={`px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border ${
                    selectedOrder.status === 'cancelled'
                      ? 'bg-red-500/10 text-red-400 border-red-500/20'
                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  }`}
                >
                  {selectedOrder.status}
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
