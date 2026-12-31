import React, { useState, useEffect, useCallback } from 'react';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Receipt,
  RefreshCw,
  Download,
  AlertTriangle,
  ArrowUpRight,
  Star,
  X,
  Package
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
import { apiRequest, formatCurrency, getCachedApi, getTodayDateStr } from '../../utils/api';
import { loadPdfTools } from '../../utils/pdfExport';
import { useUI } from '../Common/UIContext';

const Dashboard = ({ onNavigate }) => {
  const { notify } = useUI();
  const [summary, setSummary] = useState(() => getCachedApi('/analytics/summary') || {
    totalRevenue: 0,
    totalOrders: 0,
    totalExpenses: 0,
    totalPurchases: 0,
    totalOperatingExpenses: 0,
    netProfit: 0,
    todayRevenue: 0,
    todayOrders: 0,
    thisMonthRevenue: 0,
    thisMonthOrders: 0,
    thisMonthProfit: 0,
    lowStockCount: 0,
    lowStockItems: []
  });
  const [categoryVelocity, setCategoryVelocity] = useState(() => getCachedApi('/analytics/velocity') || []);
  const [productVelocity, setProductVelocity] = useState(() => getCachedApi('/analytics/product-velocity') || []);
  const [dailyTrend, setDailyTrend] = useState(() => {
    const cached = getCachedApi('/orders/daily-history');
    const days = Array.isArray(cached?.days) ? cached.days : [];
    return [...days].slice(0, 14).reverse().map((d) => ({
      date: d.date.slice(5),
      sales: Number(d.net_sales) || 0,
      costs: Number((d.purchase_cost || 0) + (d.operating_expense || 0))
    }));
  });
  const [orders, setOrders] = useState(() => getCachedApi('/orders?limit=12') || []);
  const [socialIntel, setSocialIntel] = useState(() => getCachedApi('/analytics/social') || []);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalItems, setModalItems] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(() => !getCachedApi('/analytics/summary'));
  const [syncing, setSyncing] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const fetchAnalytics = useCallback(async (isManual = false) => {
    if (isManual) setSyncing(true);
    try {
      const [summaryData, categoryData, productData, ordersData, socialData, dailyHistoryData] = await Promise.all([
        apiRequest('/analytics/summary'),
        apiRequest('/analytics/velocity'),
        apiRequest('/analytics/product-velocity'),
        apiRequest('/orders?limit=12'),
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

      if (isManual) notify.success('Dashboard metrics refreshed.');
    } catch (error) {
      if (isManual) notify.error(error.message || 'Failed to refresh dashboard.');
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

  const downloadProductIntelligencePDF = async () => {
    const { jsPDF, autoTable } = await loadPdfTools();
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — PRODUCT PERFORMANCE REPORT', 14, 20);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

    autoTable(doc, {
      startY: 34,
      head: [['Item Name', 'Category', 'Sell Price', 'Units Sold', 'Revenue']],
      body: productVelocity.map((p) => [
        p.name,
        p.category,
        formatCurrency(p.price, 0),
        p.units_sold,
        formatCurrency(p.revenue, 0)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 9 }
    });

    doc.save(`mr-shakers-product-performance-${getTodayDateStr()}.pdf`);
  };

  const downloadOrderLogsPDF = async () => {
    setDownloading(true);
    try {
      const [detailedOrders, { jsPDF, autoTable }] = await Promise.all([
        apiRequest('/orders/detailed'),
        loadPdfTools()
      ]);
      const doc = new jsPDF();
      doc.setFontSize(18);
      doc.text('MR. SHAKERS — TRANSACTION AUDIT', 14, 20);
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

      const tableData = [];
      detailedOrders.forEach((order) => {
        tableData.push([
          { content: `#ORD-${String(order.id).padStart(3, '0')}`, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
          { content: `${order.order_date} (${order.payment_method})`, styles: { fillColor: [241, 245, 249] } },
          { content: `Total: ${formatCurrency(order.total_price, 0)}`, colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: [241, 245, 249] } }
        ]);
        order.items.forEach((item) => {
          tableData.push([
            `  • ${item.name}`,
            `Qty: ${item.quantity}`,
            formatCurrency(item.unit_price, 0),
            formatCurrency(item.quantity * item.unit_price, 0)
          ]);
        });
      });

      autoTable(doc, { startY: 34, body: tableData, theme: 'plain', styles: { fontSize: 8.5 } });
      doc.save(`mr-shakers-orders-audit-${getTodayDateStr()}.pdf`);
    } catch (error) {
      notify.error(error.message || 'Failed to export order audit.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
        Loading dashboard metrics...
      </div>
    );
  }

  const maxCategoryCount = Math.max(...categoryVelocity.map((v) => v.count), 1);

  const cards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(summary.totalRevenue || 0, 0),
      sub: `Today: ${formatCurrency(summary.todayRevenue || 0, 0)}  •  This Month: ${formatCurrency(summary.thisMonthRevenue || 0, 0)}`,
      icon: DollarSign,
      accent: 'bg-amber-50 text-amber-600'
    },
    {
      label: 'Total Orders',
      value: summary.totalOrders || 0,
      sub: `Today: ${summary.todayOrders || 0}  •  This Month: ${summary.thisMonthOrders || 0}`,
      icon: ShoppingBag,
      accent: 'bg-blue-50 text-blue-600'
    },
    {
      label: 'Total Expenses',
      value: formatCurrency(summary.totalExpenses || 0, 0),
      sub: `Stock: ${formatCurrency(summary.totalPurchases || 0, 0)}  •  OpEx: ${formatCurrency(summary.totalOperatingExpenses || 0, 0)}`,
      icon: Receipt,
      accent: 'bg-rose-50 text-rose-600'
    },
    {
      label: 'Net Profit',
      value: formatCurrency(summary.netProfit || 0, 0),
      sub: `This Month P&L: ${formatCurrency(summary.thisMonthProfit || 0, 0)}`,
      icon: TrendingUp,
      accent: (summary.netProfit || 0) >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600',
      valueClass: (summary.netProfit || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Store Overview &amp; Performance</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live revenue, order activity, stock purchases, expenses, and product analytics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onNavigate && (
            <button
              onClick={() => onNavigate('pos')}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
            >
              Open Sales POS <ArrowUpRight size={14} />
            </button>
          )}
          <button
            onClick={downloadOrderLogsPDF}
            disabled={downloading}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download size={14} /> {downloading ? 'Generating...' : 'Export Audit PDF'}
          </button>
          <button
            onClick={() => fetchAnalytics(true)}
            disabled={syncing}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Low Stock Alert */}
      {summary.lowStockCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-900 text-xs font-medium">
            <AlertTriangle size={17} className="text-amber-600 shrink-0" />
            <span>
              <strong>{summary.lowStockCount} item(s)</strong> at or below minimum stock:{' '}
              {(summary.lowStockItems || []).map((i) => `${i.name} (${i.stock_quantity} ${i.unit})`).join(', ')}
            </span>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('expenses')}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
            >
              Restock Now
            </button>
          )}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{card.label}</span>
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${card.accent}`}>
                <card.icon size={18} />
              </div>
            </div>
            <p className={`text-2xl font-bold tabular-nums ${card.valueClass || 'text-slate-900'}`}>
              {card.value}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Daily Sales vs Costs</h2>
              <p className="text-xs text-slate-500">Up to last 14 active days</p>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-amber-600 hover:text-amber-700 flex items-center gap-1"
              >
                Full History <ArrowUpRight size={13} />
              </button>
            )}
          </div>
          {dailyTrend.length === 0 ? (
            <p className="py-20 text-center text-xs text-slate-400">No daily activity recorded yet.</p>
          ) : (
            <div className="w-full h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '10px',
                      fontSize: '12px'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="sales" name="Net Sales (Rs.)" fill="#d97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="costs" name="Costs (Rs.)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900">Sales by Category</h2>
            <p className="text-xs text-slate-500">Total units sold per menu category</p>
          </div>
          <div className="space-y-4 pt-2">
            {categoryVelocity.map((cat) => {
              const pct = Math.round((cat.count / maxCategoryCount) * 100);
              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">{cat.category}</span>
                    <span className="font-bold text-slate-900 tabular-nums">{cat.count} units</span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all"
                      style={{ width: `${Math.max(pct, cat.count > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Product Intelligence Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Package size={17} className="text-amber-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Product Performance</h2>
              <p className="text-xs text-slate-500">{productVelocity.length} active sellable items</p>
            </div>
          </div>
          <button
            onClick={downloadProductIntelligencePDF}
            className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download size={13} /> Download PDF
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-2.5 pr-4 font-semibold">Item Name</th>
                <th className="py-2.5 pr-4 font-semibold">Category</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Selling Price</th>
                <th className="py-2.5 pr-4 font-semibold text-center">Units Sold</th>
                <th className="py-2.5 font-semibold text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {productVelocity.map((product) => (
                <tr key={product.id || product.name} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-semibold text-slate-900">{product.name}</td>
                  <td className="py-3 pr-4 text-slate-500">{product.category}</td>
                  <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                    {formatCurrency(product.price, 0)}
                  </td>
                  <td className="py-3 pr-4 text-center">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 font-semibold tabular-nums">
                      {product.units_sold}
                    </span>
                  </td>
                  <td className="py-3 text-right font-bold text-slate-900 tabular-nums">
                    {formatCurrency(product.revenue, 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Orders + Customer Feedback */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Orders</h2>
              <p className="text-xs text-slate-500">Click any row to view itemized receipt</p>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-amber-600 hover:text-amber-700"
              >
                View All →
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2.5 pr-3 font-semibold">Order ID</th>
                  <th className="py-2.5 pr-3 font-semibold">Date &amp; Time</th>
                  <th className="py-2.5 pr-3 font-semibold">Payment</th>
                  <th className="py-2.5 pr-3 font-semibold text-center">Status</th>
                  <th className="py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => viewOrderDetails(order)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 pr-3 font-bold text-amber-700">
                      #ORD-{String(order.id).padStart(3, '0')}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">
                      {order.order_date} •{' '}
                      {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 pr-3 uppercase text-[11px] text-slate-500">{order.payment_method}</td>
                    <td className="py-3 pr-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          order.status === 'cancelled'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3 text-right font-bold text-slate-900 tabular-nums">
                      {formatCurrency(order.total_price, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Recent Customer Feedback</h2>
          <p className="text-xs text-slate-500 mb-4">Latest ratings from guests</p>
          <div className="space-y-3">
            {socialIntel.length === 0 ? (
              <p className="text-xs text-slate-400">No feedback received yet.</p>
            ) : (
              socialIntel.slice(0, 5).map((fb) => (
                <div key={fb.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-slate-900">{fb.customer_name}</span>
                    <span className="text-xs font-bold text-amber-600 flex items-center gap-1">
                      <Star size={12} fill="currentColor" /> {fb.rating}/5
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{fb.comment || 'No comment'}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Order Detail Modal */}
      {isModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <span className="text-xs font-bold text-amber-700">#ORD-{String(selectedOrder.id).padStart(3, '0')}</span>
                <h3 className="text-lg font-bold text-slate-900">{selectedOrder.order_date}</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2.5 flex-1">
              {modalItems.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8">Loading items...</p>
              ) : (
                modalItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center p-3 rounded-xl border border-slate-100 bg-slate-50 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-slate-500">
                        {item.quantity} × {formatCurrency(item.unit_price, 0)}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatCurrency(item.quantity * item.unit_price, 0)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="p-5 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
              <div>
                <span className="text-xs text-slate-500 block">Total Paid</span>
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(selectedOrder.total_price, 0)}
                </span>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold uppercase bg-emerald-100 text-emerald-800">
                {selectedOrder.status}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
