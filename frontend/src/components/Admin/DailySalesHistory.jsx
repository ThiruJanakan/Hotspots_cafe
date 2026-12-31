import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarDays,
  TrendingUp,
  ShoppingBag,
  Download,
  X,
  Eye,
  Ban,
  Trash2,
  RefreshCw,
  ArrowRight,
  FileSpreadsheet,
  RotateCcw
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { loadPdfTools } from '../../utils/pdfExport';
import { useUI } from '../Common/UIContext';

const DailySalesHistory = ({ onJumpToPOS }) => {
  const { notify, confirmAction } = useUI();
  const [preset, setPreset] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [history, setHistory] = useState({ days: [], totals: {} });
  const [loading, setLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState(null);
  const [dayDetails, setDayDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const applyPreset = (key) => {
    setPreset(key);
    const today = getTodayDateStr();
    const now = new Date();
    const fmt = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    if (key === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (key === '7d') {
      const s = new Date(now);
      s.setDate(now.getDate() - 6);
      setStartDate(fmt(s));
      setEndDate(today);
    } else if (key === '30d') {
      const s = new Date(now);
      s.setDate(now.getDate() - 29);
      setStartDate(fmt(s));
      setEndDate(today);
    } else if (key === 'month') {
      setStartDate(`${today.slice(0, 7)}-01`);
      setEndDate(today);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const query = qs.toString() ? `?${qs.toString()}` : '';
      const data = await apiRequest(`/orders/daily-history${query}`);
      setHistory({
        days: Array.isArray(data?.days) ? data.days : [],
        totals: data?.totals || {}
      });
    } catch (error) {
      notify.error(error.message || 'Failed to load daily sales history.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, notify]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const inspectDay = async (dateStr) => {
    setSelectedDate(dateStr);
    setDetailsLoading(true);
    setDayDetails(null);
    try {
      const data = await apiRequest(`/orders/daily-details/${dateStr}`);
      setDayDetails(data);
    } catch (error) {
      notify.error(error.message || 'Failed to load day details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    const ok = await confirmAction({
      title: 'Cancel Order?',
      message: `Mark #ORD-${String(orderId).padStart(3, '0')} as cancelled? It will be excluded from active revenue while preserving audit logs.`,
      confirmLabel: 'Cancel Order',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/orders/${orderId}/status`, { method: 'PATCH', body: { status: 'cancelled' } });
      notify.success('Order marked cancelled.');
      if (selectedDate) inspectDay(selectedDate);
      fetchHistory();
    } catch (error) {
      notify.error(error.message || 'Failed to update order.');
    }
  };

  const handleRestoreOrderStatus = async (orderId) => {
    try {
      await apiRequest(`/orders/${orderId}/status`, { method: 'PATCH', body: { status: 'delivered' } });
      notify.success('Order restored to delivered.');
      if (selectedDate) inspectDay(selectedDate);
      fetchHistory();
    } catch (error) {
      notify.error(error.message || 'Failed to restore order.');
    }
  };

  const handleSoftDeleteOrder = async (orderId) => {
    const ok = await confirmAction({
      title: 'Archive Order?',
      message: `Archive #ORD-${String(orderId).padStart(3, '0')} from active logs?`,
      confirmLabel: 'Archive Order',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/orders/${orderId}`, { method: 'DELETE' });
      notify.success('Order archived.');
      if (selectedDate) inspectDay(selectedDate);
      fetchHistory();
    } catch (error) {
      notify.error(error.message || 'Failed to archive order.');
    }
  };

  const exportDailyHistoryCSV = () => {
    const rows = [
      ['Date', 'Active Orders', 'Cancelled Orders', 'Units Sold', 'Discounts', 'Net Sales', 'Day Costs', 'Net Cashflow'],
      ...history.days.map((d) => [
        d.date,
        d.active_orders,
        d.cancelled_orders,
        d.units_sold,
        d.discounts,
        d.net_sales,
        (d.purchase_cost || 0) + (d.operating_expense || 0),
        d.net_cashflow
      ])
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mr-shakers-daily-sales-${getTodayDateStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportDailyHistoryPDF = async () => {
    const { jsPDF, autoTable } = await loadPdfTools();
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — DAILY SALES HISTORY', 14, 20);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

    autoTable(doc, {
      startY: 34,
      head: [['Date', 'Orders', 'Units', 'Discounts', 'Net Sales', 'Day Costs', 'Cashflow']],
      body: history.days.map((d) => [
        d.date,
        d.active_orders,
        d.units_sold,
        formatCurrency(d.discounts, 0),
        formatCurrency(d.net_sales, 0),
        formatCurrency((d.purchase_cost || 0) + (d.operating_expense || 0), 0),
        formatCurrency(d.net_cashflow, 0)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 }
    });
    doc.save(`mr-shakers-daily-sales-${getTodayDateStr()}.pdf`);
  };

  const exportSingleDayPDF = async () => {
    if (!dayDetails) return;
    const { jsPDF, autoTable } = await loadPdfTools();
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`MR. SHAKERS — DAY REPORT (${dayDetails.date})`, 14, 20);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(
      `Orders: ${dayDetails.summary.orders_count} | Units: ${dayDetails.summary.units_sold} | Net Sales: ${formatCurrency(dayDetails.summary.net_sales, 0)}`,
      14,
      27
    );
    autoTable(doc, {
      startY: 34,
      head: [['Item Sold', 'Category', 'Units', 'Revenue']],
      body: dayDetails.items_breakdown.map((i) => [
        i.name,
        i.category,
        i.units_sold,
        formatCurrency(i.gross_revenue, 0)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 9 }
    });
    doc.save(`mr-shakers-day-${dayDetails.date}.pdf`);
  };

  const formatWeekday = (dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
  };

  const chartData = [...history.days]
    .slice(0, 30)
    .reverse()
    .map((d) => ({
      date: d.date.slice(5),
      sales: Number(d.net_sales) || 0,
      costs: Number((d.purchase_cost || 0) + (d.operating_expense || 0))
    }));

  const { totals } = history;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Daily Sales History</h2>
          <p className="text-xs text-slate-500">Day-by-day sales, units, discounts &amp; cashflow breakdown</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {onJumpToPOS && (
            <button
              onClick={onJumpToPOS}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
            >
              Add Sale <ArrowRight size={13} />
            </button>
          )}
          <button
            onClick={exportDailyHistoryCSV}
            disabled={history.days.length === 0}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet size={13} /> CSV
          </button>
          <button
            onClick={exportDailyHistoryPDF}
            disabled={history.days.length === 0}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download size={13} /> Export PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All Days' },
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'month', label: 'This Month' }
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                preset === p.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">From</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setPreset('custom');
              setStartDate(e.target.value);
            }}
            className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
          />
          <span className="text-xs text-slate-500 font-medium">To</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setPreset('custom');
              setEndDate(e.target.value);
            }}
            className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
          />
          <button
            onClick={fetchHistory}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase block">Active Days</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{totals.total_days || 0}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase block">Orders / Units</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {totals.total_orders || 0}{' '}
            <span className="text-xs text-slate-500 font-normal">({totals.total_units || 0} units)</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase block">Net Sales Revenue</span>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {formatCurrency(totals.total_revenue || 0, 0)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase block">Net Cashflow</span>
          <p
            className={`text-2xl font-bold mt-1 tabular-nums ${
              (totals.net_cashflow || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'
            }`}
          >
            {formatCurrency(totals.net_cashflow || 0, 0)}
          </p>
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <TrendingUp size={16} className="text-amber-600" /> Daily Sales vs Costs
          </h3>
          <div className="w-full h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#e2e8f0', borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="sales" name="Net Sales (Rs.)" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="costs" name="Costs (Rs.)" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <CalendarDays size={16} className="text-amber-600" />
          <h3 className="text-sm font-bold text-slate-900">Daily Breakdown</h3>
        </div>
        {loading ? (
          <p className="py-10 text-center text-xs text-slate-400">Loading days...</p>
        ) : history.days.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">No entries found for this date range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3 text-center">Orders</th>
                  <th className="py-2.5 px-3 text-center">Units</th>
                  <th className="py-2.5 px-3 text-right">Discounts</th>
                  <th className="py-2.5 px-3 text-right">Net Sales</th>
                  <th className="py-2.5 px-3 text-right">Day Costs</th>
                  <th className="py-2.5 px-3 text-right">Net Cashflow</th>
                  <th className="py-2.5 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.days.map((day) => {
                  const dayCosts = (day.purchase_cost || 0) + (day.operating_expense || 0);
                  return (
                    <tr
                      key={day.date}
                      onClick={() => inspectDay(day.date)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-900 block">{formatWeekday(day.date)}</span>
                        <span className="text-[11px] text-slate-400">{day.date}</span>
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-slate-800">
                        {day.active_orders}
                        {day.cancelled_orders > 0 && (
                          <span className="ml-1 text-[10px] text-red-600">({day.cancelled_orders} void)</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center text-slate-700">{day.units_sold}</td>
                      <td className="py-3 px-3 text-right text-slate-500 tabular-nums">
                        {formatCurrency(day.discounts, 0)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-amber-700 tabular-nums">
                        {formatCurrency(day.net_sales, 0)}
                      </td>
                      <td className="py-3 px-3 text-right text-red-600 tabular-nums">
                        {formatCurrency(dayCosts, 0)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-bold tabular-nums ${
                          day.net_cashflow >= 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {formatCurrency(day.net_cashflow, 0)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            inspectDay(day.date);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1"
                        >
                          <Eye size={12} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Day Drill-Down Modal */}
      {selectedDate && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
          <div onClick={() => setSelectedDate(null)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-4xl bg-white border border-slate-200 rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-slate-200">
              <div>
                <span className="text-xs font-semibold text-amber-700">Daily Audit</span>
                <h3 className="text-xl font-bold text-slate-900">{formatWeekday(selectedDate)}</h3>
              </div>
              <div className="flex items-center gap-2">
                {dayDetails && (
                  <button
                    onClick={exportSingleDayPDF}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download size={13} /> Day PDF
                  </button>
                )}
                <button
                  onClick={() => setSelectedDate(null)}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {detailsLoading || !dayDetails ? (
              <p className="py-12 text-center text-xs text-slate-400">Loading day details...</p>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                    <span className="text-[11px] text-slate-500 font-semibold block">Net Sales</span>
                    <span className="text-lg font-bold text-amber-700 tabular-nums">
                      {formatCurrency(dayDetails.summary.net_sales, 0)}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                    <span className="text-[11px] text-slate-500 font-semibold block">Orders / Units</span>
                    <span className="text-lg font-bold text-slate-900">
                      {dayDetails.summary.orders_count} / {dayDetails.summary.units_sold}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                    <span className="text-[11px] text-slate-500 font-semibold block">Avg Order</span>
                    <span className="text-lg font-bold text-slate-900 tabular-nums">
                      {formatCurrency(dayDetails.summary.avg_order_value, 0)}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                    <span className="text-[11px] text-slate-500 font-semibold block">Day Cashflow</span>
                    <span
                      className={`text-lg font-bold tabular-nums ${
                        dayDetails.summary.net_cashflow >= 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {formatCurrency(dayDetails.summary.net_cashflow, 0)}
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <ShoppingBag size={13} className="text-amber-600" /> Items Sold on {dayDetails.date}
                  </h4>
                  {dayDetails.items_breakdown.length === 0 ? (
                    <p className="text-xs text-slate-400">No items sold on this day.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {dayDetails.items_breakdown.map((item, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-between items-center text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">{item.name}</p>
                            <p className="text-slate-500">
                              {item.category} • {item.units_sold} sold
                            </p>
                          </div>
                          <span className="font-bold text-slate-900 tabular-nums">
                            {formatCurrency(item.gross_revenue, 0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                    Orders ({dayDetails.orders.length})
                  </h4>
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {dayDetails.orders.map((ord) => (
                      <div key={ord.id} className="border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-amber-700">#ORD-{String(ord.id).padStart(3, '0')}</span>
                            <span className="text-slate-500">
                              {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-semibold uppercase text-slate-600">
                              {ord.payment_method}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                ord.status === 'cancelled'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {ord.status}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 text-sm mr-1 tabular-nums">
                              {formatCurrency(ord.total_price, 0)}
                            </span>
                            {ord.status !== 'cancelled' ? (
                              <button
                                onClick={() => handleCancelOrder(ord.id)}
                                title="Cancel Order"
                                className="p-1.5 rounded-lg border border-slate-200 text-amber-700 hover:bg-amber-50"
                              >
                                <Ban size={13} />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleRestoreOrderStatus(ord.id)}
                                title="Reactivate Order"
                                className="p-1.5 rounded-lg border border-slate-200 text-emerald-700 hover:bg-emerald-50"
                              >
                                <RotateCcw size={13} />
                              </button>
                            )}
                            <button
                              onClick={() => handleSoftDeleteOrder(ord.id)}
                              title="Archive Order"
                              className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                          {ord.items.map((it, idx) => (
                            <span key={idx}>
                              {it.quantity}× {it.name} ({formatCurrency(it.unit_price, 0)})
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DailySalesHistory;
