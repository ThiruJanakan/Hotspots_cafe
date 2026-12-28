import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Receipt,
  Download,
  FileSpreadsheet,
  CalendarRange,
  Percent,
  ChevronLeft,
  ChevronRight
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

function shiftDateStr(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

const WeeklyReport = () => {
  const { notify } = useUI();
  const [anchorDate, setAnchorDate] = useState(getTodayDateStr());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoSelectedInitial, setAutoSelectedInitial] = useState(false);

  const fetchReport = useCallback(async (targetDate) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/analytics/weekly-report?weekStart=${targetDate}`);
      if (
        !autoSelectedInitial &&
        data?.summary?.totalOrders === 0 &&
        data?.summary?.totalExpenses === 0 &&
        Array.isArray(data?.availableWeeks) &&
        data.availableWeeks.length > 0
      ) {
        const latestWeekStart = data.availableWeeks[0].weekStart;
        setAutoSelectedInitial(true);
        if (latestWeekStart !== data.period.weekStart) {
          setAnchorDate(latestWeekStart);
          return;
        }
      }
      setAutoSelectedInitial(true);
      setReport(data);
    } catch (error) {
      notify.error(error.message || 'Failed to load weekly report.');
    } finally {
      setLoading(false);
    }
  }, [autoSelectedInitial, notify]);

  useEffect(() => {
    fetchReport(anchorDate);
  }, [anchorDate, fetchReport]);

  const exportWeeklyPDF = () => {
    if (!report) return;
    const doc = new jsPDF();
    const { period, summary, dailyBreakdown, expenseBreakdown } = report;

    doc.setFontSize(22);
    doc.setTextColor(184, 150, 87);
    doc.text('MR. SHAKERS', 14, 20);
    doc.setFontSize(13);
    doc.setTextColor(60);
    doc.text(`WEEKLY REPORT — ${period.label}`, 14, 29);
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 36);

    autoTable(doc, {
      startY: 43,
      head: [['Weekly Metric', 'Amount / Value']],
      body: [
        ['Total Orders', String(summary.totalOrders)],
        ['Units Sold', String(summary.unitsSold)],
        ['Gross Sales', formatCurrency(summary.grossSales, 0)],
        ['Discounts', formatCurrency(summary.totalDiscounts, 0)],
        ['Net Sales Revenue', formatCurrency(summary.totalRevenue, 0)],
        ['Stock Purchases Cost', formatCurrency(summary.purchaseCosts, 0)],
        ['Operating Expenses', formatCurrency(summary.operatingExpenses, 0)],
        ['Total Expenses', formatCurrency(summary.totalExpenses, 0)],
        ['Net Profit / Loss', formatCurrency(summary.netProfit, 0)],
        ['Profit Margin', `${summary.profitMarginPercent}%`]
      ],
      theme: 'grid',
      headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0] },
      styles: { fontSize: 9 }
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [['Date', 'Day', 'Orders', 'Units', 'Revenue', 'Purchases', 'OpEx', 'Net Profit']],
      body: dailyBreakdown.map((d) => [
        d.date,
        d.dayName,
        d.orders,
        d.unitsSold,
        formatCurrency(d.revenue, 0),
        formatCurrency(d.purchases, 0),
        formatCurrency(d.operatingExpenses, 0),
        formatCurrency(d.profit, 0)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [30, 30, 30], textColor: [238, 193, 112] },
      styles: { fontSize: 8.5 }
    });

    if (expenseBreakdown.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Category', 'Type', 'Entries', 'Amount']],
        body: expenseBreakdown.map((e) => [
          e.category,
          e.type === 'purchase' ? 'Stock Purchase' : 'Operating Expense',
          e.entries,
          formatCurrency(e.amount, 0)
        ]),
        theme: 'grid',
        headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0] },
        styles: { fontSize: 8.5 }
      });
    }

    doc.save(`mr-shakers-weekly-report-${period.weekStart}.pdf`);
  };

  const exportWeeklyCSV = () => {
    if (!report) return;
    const rows = [
      ['Date', 'Day', 'Orders', 'Units Sold', 'Revenue', 'Stock Purchases', 'Operating Expenses', 'Total Expenses', 'Net Profit'],
      ...report.dailyBreakdown.map((d) => [
        d.date,
        d.dayName,
        d.orders,
        d.unitsSold,
        d.revenue,
        d.purchases,
        d.operatingExpenses,
        d.totalExpenses,
        d.profit
      ])
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mr-shakers-weekly-report-${report.period.weekStart}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const s = report?.summary || {};
  const isProfit = (s.netProfit || 0) >= 0;

  return (
    <div className="space-y-8 pb-24 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-end gap-6">
        <div>
          <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.5em] block mb-2">
            7-Day Performance Window
          </span>
          <h1 className="text-4xl md:text-5xl font-serif font-black italic text-white uppercase tracking-tighter leading-none">
            Weekly <span className="text-gold-vibrant not-italic">Report.</span>
          </h1>
          <p className="text-white/40 text-xs uppercase tracking-[0.25em] mt-2">
            Monday–Sunday revenue, stock purchases, expenses & week-over-week trends
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportWeeklyCSV}
            disabled={!report}
            className="px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white/75 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-40"
          >
            <FileSpreadsheet size={15} /> CSV
          </button>
          <button
            onClick={exportWeeklyPDF}
            disabled={!report}
            className="px-6 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:brightness-110 disabled:opacity-40 gold-glow"
          >
            <Download size={15} /> Download Weekly PDF
          </button>
        </div>
      </div>

      {/* Week Selector */}
      <div className="glass-card p-5 rounded-[28px] border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-gold-vibrant text-xs font-black uppercase tracking-widest">
            <CalendarRange size={16} /> Week:
          </div>
          <button
            onClick={() => setAnchorDate(shiftDateStr(report?.period?.weekStart || anchorDate, -7))}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-white"
            title="Previous Week"
          >
            <ChevronLeft size={15} />
          </button>
          <input
            type="date"
            value={report?.period?.weekStart || anchorDate}
            onChange={(e) => e.target.value && setAnchorDate(e.target.value)}
            className="bg-black/60 border border-white/10 rounded-xl px-4 py-2 text-xs font-bold text-white outline-none focus:border-gold-vibrant"
          />
          <button
            onClick={() => setAnchorDate(shiftDateStr(report?.period?.weekStart || anchorDate, 7))}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-white"
            title="Next Week"
          >
            <ChevronRight size={15} />
          </button>
          {report?.period && (
            <span className="text-xs font-bold text-white/75 ml-1">
              {report.period.weekStart} → {report.period.weekEnd}
            </span>
          )}
        </div>

        {report?.availableWeeks?.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] text-white/35 uppercase font-bold mr-1">Active Weeks:</span>
            {report.availableWeeks.slice(0, 5).map((w) => {
              const selected = w.weekStart === report.period.weekStart;
              return (
                <button
                  key={w.weekStart}
                  onClick={() => setAnchorDate(w.weekStart)}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-all ${
                    selected
                      ? 'bg-gold-vibrant text-black'
                      : 'bg-white/5 text-white/55 hover:text-white border border-white/10'
                  }`}
                >
                  {w.weekStart.slice(5)} – {w.weekEnd.slice(5)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {loading || !report ? (
        <div className="py-24 text-center text-xs uppercase tracking-[0.4em] text-white/30">
          Compiling Weekly Report...
        </div>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <div className="glass-card p-7 rounded-[32px] border border-white/10">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">
                  Weekly Revenue
                </span>
                <DollarSign size={18} className="text-gold-vibrant" />
              </div>
              <p className="text-3xl font-serif font-black italic text-white">
                {formatCurrency(s.totalRevenue, 0)}
              </p>
              <p className="text-[11px] text-white/40 mt-2">
                {s.totalOrders} orders • {s.unitsSold} units sold
              </p>
            </div>

            <div className="glass-card p-7 rounded-[32px] border border-white/10">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">
                  Weekly Expenses
                </span>
                <Receipt size={18} className="text-red-400" />
              </div>
              <p className="text-3xl font-serif font-black italic text-red-400">
                {formatCurrency(s.totalExpenses, 0)}
              </p>
              <p className="text-[11px] text-white/40 mt-2">
                Stock: {formatCurrency(s.purchaseCosts, 0)} • OpEx: {formatCurrency(s.operatingExpenses, 0)}
              </p>
            </div>

            <div className="glass-card p-7 rounded-[32px] border border-white/10">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">
                  Weekly Net {isProfit ? 'Profit' : 'Loss'}
                </span>
                {isProfit ? (
                  <TrendingUp size={18} className="text-emerald-400" />
                ) : (
                  <TrendingDown size={18} className="text-red-400" />
                )}
              </div>
              <p className={`text-3xl font-serif font-black italic ${isProfit ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(s.netProfit, 0)}
              </p>
              <p className="text-[11px] text-white/40 mt-2">
                Discounts: {formatCurrency(s.totalDiscounts, 0)}
              </p>
            </div>

            <div className="glass-card p-7 rounded-[32px] border border-white/10">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">
                  Profit Margin
                </span>
                <Percent size={18} className="text-gold-vibrant" />
              </div>
              <p
                className={`text-3xl font-serif font-black italic ${
                  s.profitMarginPercent >= 0 ? 'text-gold-vibrant' : 'text-red-400'
                }`}
              >
                {s.profitMarginPercent}%
              </p>
              <p className="text-[11px] text-white/40 mt-2">
                Avg ticket: {formatCurrency(s.avgOrderValue, 0)}
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            <div className="glass-card p-8 rounded-[36px] border border-white/10">
              <h2 className="text-xl font-serif font-black italic text-white uppercase mb-1">
                7-Day Breakdown (Mon – Sun)
              </h2>
              <p className="text-[10px] text-white/35 uppercase tracking-widest mb-6">
                Daily Revenue vs Total Expenses in Selected Week
              </p>
              <div className="w-full h-[270px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.dailyBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="dayName" stroke="rgba(255,255,255,0.45)" fontSize={11} />
                    <YAxis stroke="rgba(255,255,255,0.45)" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0c0c0c',
                        borderColor: 'rgba(238,193,112,0.3)',
                        borderRadius: '14px',
                        fontSize: '12px'
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="revenue" name="Revenue" fill="#eec170" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="totalExpenses" name="Expenses" fill="#ef4444" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-8 rounded-[36px] border border-white/10">
              <h2 className="text-xl font-serif font-black italic text-white uppercase mb-1">
                8-Week Comparison Trend
              </h2>
              <p className="text-[10px] text-white/35 uppercase tracking-widest mb-6">
                Week-over-Week Revenue, Expenses & Profit
              </p>
              <div className="w-full h-[270px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.weeklyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="label" stroke="rgba(255,255,255,0.45)" fontSize={10} />
                    <YAxis stroke="rgba(255,255,255,0.45)" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0c0c0c',
                        borderColor: 'rgba(238,193,112,0.3)',
                        borderRadius: '14px',
                        fontSize: '12px'
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="revenue" name="Revenue" fill="#eec170" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="totalExpenses" name="Expenses" fill="#ef4444" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="profit" name="Profit" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 7-Day Table */}
          <div className="glass-card p-8 rounded-[36px] border border-white/10 overflow-x-auto">
            <h3 className="text-xl font-serif font-black italic text-white uppercase mb-6">
              Day-by-Day Weekly Ledger ({report.period.label})
            </h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-widest">
                  <th className="pb-4">Day</th>
                  <th className="pb-4 text-center">Orders</th>
                  <th className="pb-4 text-center">Units Sold</th>
                  <th className="pb-4 text-right">Revenue</th>
                  <th className="pb-4 text-right">Stock Purchases</th>
                  <th className="pb-4 text-right">Operating Expenses</th>
                  <th className="pb-4 text-right">Net Profit / Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {report.dailyBreakdown.map((d) => (
                  <tr key={d.date} className="hover:bg-white/[0.02]">
                    <td className="py-3.5">
                      <span className="font-bold text-white">{d.dayName}</span>
                      <span className="text-white/40 ml-2 text-[11px]">{d.date}</span>
                    </td>
                    <td className="py-3.5 text-center text-white/75">{d.orders}</td>
                    <td className="py-3.5 text-center text-white/75">{d.unitsSold}</td>
                    <td className="py-3.5 text-right font-bold text-gold-vibrant">
                      {formatCurrency(d.revenue, 0)}
                    </td>
                    <td className="py-3.5 text-right text-sky-400">{formatCurrency(d.purchases, 0)}</td>
                    <td className="py-3.5 text-right text-amber-400">{formatCurrency(d.operatingExpenses, 0)}</td>
                    <td
                      className={`py-3.5 text-right font-black ${
                        d.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {formatCurrency(d.profit, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Top Products & Category Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="glass-card p-8 rounded-[36px] border border-white/10">
              <h3 className="text-xl font-serif font-black italic text-white uppercase mb-5">
                Weekly Expense Breakdown
              </h3>
              {report.expenseBreakdown.length === 0 ? (
                <p className="text-xs text-white/35">No stock purchases or operating expenses logged this week.</p>
              ) : (
                <div className="space-y-3">
                  {report.expenseBreakdown.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center bg-white/[0.02] border border-white/5 rounded-2xl px-4 py-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{item.category}</span>
                        <span className="text-[10px] text-white/40 ml-2 uppercase">
                          {item.type === 'purchase' ? 'Stock Purchase' : 'Operating'} • {item.entries}
                        </span>
                      </div>
                      <span className="font-black text-red-400">{formatCurrency(item.amount, 0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-card p-8 rounded-[36px] border border-white/10">
              <h3 className="text-xl font-serif font-black italic text-white uppercase mb-5">
                Top Items Sold This Week
              </h3>
              {report.topProducts.length === 0 ? (
                <p className="text-xs text-white/35">No item sales recorded in this week.</p>
              ) : (
                <div className="space-y-3">
                  {report.topProducts.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center bg-white/[0.02] border border-white/5 rounded-2xl px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">{p.name}</p>
                        <p className="text-[10px] text-white/40">
                          {p.category} • {p.units_sold} sold
                        </p>
                      </div>
                      <span className="font-black text-gold-vibrant">{formatCurrency(p.revenue, 0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default WeeklyReport;
