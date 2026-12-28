import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Receipt,
  Download,
  FileSpreadsheet,
  Calendar,
  Percent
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
import { apiRequest, formatCurrency } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MonthlyReport = () => {
  const { notify } = useUI();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [availableMonths, setAvailableMonths] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [initializedPeriod, setInitializedPeriod] = useState(false);

  const loadAvailableMonths = useCallback(async () => {
    try {
      const months = await apiRequest('/analytics/available-months');
      const list = Array.isArray(months) ? months : [];
      setAvailableMonths(list);

      // If current month has no data yet, default cleanly to the most recent active month on first load
      if (!initializedPeriod && list.length > 0) {
        const current = new Date();
        const currentKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
        if (!list.includes(currentKey)) {
          const [y, m] = list[0].split('-').map(Number);
          setYear(y);
          setMonth(m);
        }
        setInitializedPeriod(true);
      }
    } catch {
      // Non-fatal
    }
  }, [initializedPeriod]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/analytics/monthly-report?year=${year}&month=${month}`);
      setReport(data);
    } catch (error) {
      notify.error(error.message || 'Failed to load monthly P&L report.');
    } finally {
      setLoading(false);
    }
  }, [year, month, notify]);

  useEffect(() => {
    loadAvailableMonths();
  }, [loadAvailableMonths]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const exportMonthlyPDF = () => {
    if (!report) return;
    const doc = new jsPDF();
    const { period, summary, expenseBreakdown, dailyBreakdown } = report;

    doc.setFontSize(22);
    doc.setTextColor(184, 150, 87);
    doc.text('MR. SHAKERS', 14, 20);
    doc.setFontSize(13);
    doc.setTextColor(60);
    doc.text(`MONTHLY PROFIT & EXPENSE REPORT — ${period.label.toUpperCase()}`, 14, 29);
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 36);

    autoTable(doc, {
      startY: 43,
      head: [['Metric', 'Value']],
      body: [
        ['Total Orders', String(summary.totalOrders)],
        ['Total Units Sold', String(summary.unitsSold)],
        ['Gross Sales (Before Discounts)', formatCurrency(summary.grossSales, 0)],
        ['Discounts Given', formatCurrency(summary.totalDiscounts, 0)],
        ['Net Sales Revenue', formatCurrency(summary.totalRevenue, 0)],
        ['Purchased Items Cost', formatCurrency(summary.purchaseCosts, 0)],
        ['Operating Expenses', formatCurrency(summary.operatingExpenses, 0)],
        ['Total Expenses', formatCurrency(summary.totalExpenses, 0)],
        ['Net Profit / Loss', formatCurrency(summary.netProfit, 0)],
        ['Profit Margin', `${summary.profitMarginPercent}%`]
      ],
      theme: 'grid',
      headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0] },
      styles: { fontSize: 9 }
    });

    if (expenseBreakdown.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Expense Category', 'Type', 'Entries', 'Amount']],
        body: expenseBreakdown.map((e) => [
          e.category,
          e.type === 'purchase' ? 'Purchased Items' : 'Operating Expense',
          e.entries,
          formatCurrency(e.amount, 0)
        ]),
        theme: 'grid',
        headStyles: { fillColor: [30, 30, 30], textColor: [238, 193, 112] },
        styles: { fontSize: 8.5 }
      });
    }

    if (dailyBreakdown.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Date', 'Orders', 'Revenue', 'Purchases', 'OpEx', 'Net Profit']],
        body: dailyBreakdown.map((d) => [
          d.date,
          d.orders,
          formatCurrency(d.revenue, 0),
          formatCurrency(d.purchases, 0),
          formatCurrency(d.operatingExpenses, 0),
          formatCurrency(d.profit, 0)
        ]),
        theme: 'grid',
        headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0] },
        styles: { fontSize: 8.5 }
      });
    }

    doc.save(`mr-shakers-monthly-pnl-${period.monthKey}.pdf`);
  };

  const exportCSV = () => {
    if (!report) return;
    const rows = [
      ['Date', 'Orders', 'Revenue', 'Purchased Items', 'Operating Expenses', 'Total Expenses', 'Net Profit'],
      ...report.dailyBreakdown.map((d) => [
        d.date,
        d.orders,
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
    a.download = `mr-shakers-monthly-pnl-${report.period.monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const yearsOptions = Array.from(
    new Set([
      now.getFullYear(),
      now.getFullYear() - 1,
      ...availableMonths.map((ym) => Number(ym.split('-')[0]))
    ])
  ).sort((a, b) => b - a);

  const s = report?.summary || {};
  const isProfit = (s.netProfit || 0) >= 0;

  return (
    <div className="space-y-8 pb-24 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-end gap-6">
        <div>
          <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.5em] block mb-2">
            Financial Statements
          </span>
          <h1 className="text-4xl md:text-5xl font-serif font-black italic text-white uppercase tracking-tighter leading-none">
            Monthly <span className="text-gold-vibrant not-italic">Profit & Loss.</span>
          </h1>
          <p className="text-white/40 text-xs uppercase tracking-[0.25em] mt-2">
            Monthly revenue vs purchased items & operating expenses
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportCSV}
            disabled={!report}
            className="px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white/75 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-40"
          >
            <FileSpreadsheet size={15} /> CSV
          </button>
          <button
            onClick={exportMonthlyPDF}
            disabled={!report}
            className="px-6 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:brightness-110 disabled:opacity-40 gold-glow"
          >
            <Download size={15} /> Download P&L PDF
          </button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="glass-card p-5 rounded-[28px] border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-gold-vibrant text-xs font-black uppercase tracking-widest">
            <Calendar size={16} /> Period:
          </div>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="bg-black/60 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-bold text-white outline-none focus:border-gold-vibrant"
          >
            {yearsOptions.map((y) => (
              <option key={y} value={y} className="bg-black">
                {y}
              </option>
            ))}
          </select>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="bg-black/60 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-bold text-white outline-none focus:border-gold-vibrant"
          >
            {MONTHS.map((label, idx) => (
              <option key={label} value={idx + 1} className="bg-black">
                {label}
              </option>
            ))}
          </select>
        </div>

        {availableMonths.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] text-white/35 uppercase font-bold mr-1">Active Months:</span>
            {availableMonths.slice(0, 6).map((ym) => {
              const [y, m] = ym.split('-').map(Number);
              const selected = y === year && m === month;
              return (
                <button
                  key={ym}
                  onClick={() => {
                    setYear(y);
                    setMonth(m);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-all ${
                    selected
                      ? 'bg-gold-vibrant text-black'
                      : 'bg-white/5 text-white/50 hover:text-white border border-white/10'
                  }`}
                >
                  {MONTHS[m - 1].slice(0, 3)} {y}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {loading || !report ? (
        <div className="py-24 text-center text-xs uppercase tracking-[0.4em] text-white/30">
          Compiling Monthly P&L...
        </div>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <div className="glass-card p-7 rounded-[32px] border border-white/10">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">
                  Monthly Revenue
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
                  Total Expenses
                </span>
                <Receipt size={18} className="text-red-400" />
              </div>
              <p className="text-3xl font-serif font-black italic text-red-400">
                {formatCurrency(s.totalExpenses, 0)}
              </p>
              <p className="text-[11px] text-white/40 mt-2">
                Purchases: {formatCurrency(s.purchaseCosts, 0)} • OpEx: {formatCurrency(s.operatingExpenses, 0)}
              </p>
            </div>

            <div className="glass-card p-7 rounded-[32px] border border-white/10">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">
                  Net {isProfit ? 'Profit' : 'Loss'}
                </span>
                {isProfit ? (
                  <TrendingUp size={18} className="text-emerald-400" />
                ) : (
                  <TrendingDown size={18} className="text-red-400" />
                )}
              </div>
              <p
                className={`text-3xl font-serif font-black italic ${
                  isProfit ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatCurrency(s.netProfit, 0)}
              </p>
              <p className="text-[11px] text-white/40 mt-2">
                Discounts given: {formatCurrency(s.totalDiscounts, 0)}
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
                Avg order value: {formatCurrency(s.avgOrderValue, 0)}
              </p>
            </div>
          </div>

          {/* 12-Month Trend Chart */}
          <div className="glass-card p-8 rounded-[36px] border border-white/10">
            <h2 className="text-xl font-serif font-black italic text-white uppercase mb-1">
              {year} Monthly Revenue vs Expenses vs Profit
            </h2>
            <p className="text-[10px] text-white/35 uppercase tracking-widest mb-6">
              Full year comparison across all 12 months
            </p>
            <div className="w-full h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="rgba(255,255,255,0.45)" fontSize={11} />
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
                  <Bar dataKey="totalExpenses" name="Total Expenses" fill="#ef4444" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Expense Breakdown + Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="glass-card p-8 rounded-[36px] border border-white/10">
              <h3 className="text-xl font-serif font-black italic text-white uppercase mb-6">
                Expense Breakdown ({report.period.label})
              </h3>
              {report.expenseBreakdown.length === 0 ? (
                <p className="text-xs text-white/35 py-8">No purchases or expenses recorded in this month.</p>
              ) : (
                <div className="space-y-4">
                  {report.expenseBreakdown.map((item, idx) => {
                    const pct = s.totalExpenses > 0 ? Math.round((item.amount / s.totalExpenses) * 100) : 0;
                    return (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-white">
                            {item.category}{' '}
                            <span className="text-[10px] text-white/40 uppercase ml-1">
                              ({item.type === 'purchase' ? 'Purchased Items' : 'Operating'} • {item.entries})
                            </span>
                          </span>
                          <span className="font-black text-red-400">
                            {formatCurrency(item.amount, 0)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              item.type === 'purchase' ? 'bg-sky-400' : 'bg-amber-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="glass-card p-8 rounded-[36px] border border-white/10">
              <h3 className="text-xl font-serif font-black italic text-white uppercase mb-6">
                Top Performing Items ({report.period.label})
              </h3>
              {report.topProducts.length === 0 ? (
                <p className="text-xs text-white/35 py-8">No item sales recorded in this month.</p>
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
                          {p.category} • {p.units_sold} units sold
                        </p>
                      </div>
                      <span className="font-black text-gold-vibrant">{formatCurrency(p.revenue, 0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Daily P&L Ledger inside selected month */}
          <div className="glass-card p-8 rounded-[36px] border border-white/10 overflow-x-auto">
            <h3 className="text-xl font-serif font-black italic text-white uppercase mb-6">
              Daily P&L Breakdown ({report.period.label})
            </h3>
            {report.dailyBreakdown.length === 0 ? (
              <p className="text-xs text-white/35 py-8">No daily entries in this month.</p>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-widest">
                    <th className="pb-4">Date</th>
                    <th className="pb-4 text-center">Orders</th>
                    <th className="pb-4 text-right">Revenue</th>
                    <th className="pb-4 text-right">Purchased Items</th>
                    <th className="pb-4 text-right">Operating Expenses</th>
                    <th className="pb-4 text-right">Total Expenses</th>
                    <th className="pb-4 text-right">Net Profit / Loss</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {report.dailyBreakdown.map((d) => (
                    <tr key={d.date} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 font-bold text-white">{d.date}</td>
                      <td className="py-3.5 text-center text-white/70">{d.orders}</td>
                      <td className="py-3.5 text-right font-bold text-gold-vibrant">
                        {formatCurrency(d.revenue, 0)}
                      </td>
                      <td className="py-3.5 text-right text-sky-400">{formatCurrency(d.purchases, 0)}</td>
                      <td className="py-3.5 text-right text-amber-400">{formatCurrency(d.operatingExpenses, 0)}</td>
                      <td className="py-3.5 text-right text-red-400">{formatCurrency(d.totalExpenses, 0)}</td>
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
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default MonthlyReport;
