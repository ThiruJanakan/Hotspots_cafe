import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { apiRequest, formatCurrency } from '../../utils/api';
import { loadPdfTools } from '../../utils/pdfExport';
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
  const [periodReady, setPeriodReady] = useState(false);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    const initPeriod = async () => {
      try {
        const months = await apiRequest('/analytics/available-months');
        if (!active) return;
        const list = Array.isArray(months) ? months : [];
        setAvailableMonths(list);

        if (list.length > 0) {
          const current = new Date();
          const currentKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
          if (!list.includes(currentKey)) {
            const [y, m] = list[0].split('-').map(Number);
            setYear(y);
            setMonth(m);
          }
        }
      } catch {
        // Non-fatal
      } finally {
        if (active) setPeriodReady(true);
      }
    };
    initPeriod();
    return () => {
      active = false;
    };
  }, []);

  const fetchReport = useCallback(async () => {
    if (!periodReady) return;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const data = await apiRequest(`/analytics/monthly-report?year=${year}&month=${month}`);
      if (seq === requestSeqRef.current) {
        setReport(data);
      }
    } catch (error) {
      if (seq === requestSeqRef.current) {
        notify.error(error.message || 'Failed to load monthly P&L report.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [periodReady, year, month, notify]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const exportMonthlyPDF = async () => {
    if (!report) return;
    const { jsPDF, autoTable } = await loadPdfTools();
    const doc = new jsPDF();
    const { period, summary, expenseBreakdown, dailyBreakdown } = report;

    doc.setFontSize(18);
    doc.text(`MR. SHAKERS — MONTHLY P&L (${period.label.toUpperCase()})`, 14, 20);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

    autoTable(doc, {
      startY: 34,
      head: [['Metric', 'Value']],
      body: [
        ['Total Orders / Units', `${summary.totalOrders} / ${summary.unitsSold}`],
        ['Net Sales Revenue', formatCurrency(summary.totalRevenue, 0)],
        ['Stock Purchases Cost', formatCurrency(summary.purchaseCosts, 0)],
        ['Operating Expenses', formatCurrency(summary.operatingExpenses, 0)],
        ['Total Expenses', formatCurrency(summary.totalExpenses, 0)],
        ['Net Profit / Loss', formatCurrency(summary.netProfit, 0)],
        ['Profit Margin', `${summary.profitMarginPercent}%`]
      ],
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 9 }
    });

    if (expenseBreakdown.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
        head: [['Category', 'Type', 'Entries', 'Amount']],
        body: expenseBreakdown.map((e) => [
          e.category,
          e.type === 'purchase' ? 'Stock Purchase' : 'Operating',
          e.entries,
          formatCurrency(e.amount, 0)
        ]),
        theme: 'grid',
        headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
        styles: { fontSize: 8.5 }
      });
    }

    if (dailyBreakdown.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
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
        headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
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
    new Set([now.getFullYear(), now.getFullYear() - 1, ...availableMonths.map((ym) => Number(ym.split('-')[0]))])
  ).sort((a, b) => b - a);

  const s = report?.summary || {};
  const isProfit = (s.netProfit || 0) >= 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Monthly Profit &amp; Expense Report</h2>
          <p className="text-xs text-slate-500">Monthly revenue vs stock purchases &amp; operating expenses</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={exportCSV}
            disabled={!report}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet size={13} /> CSV
          </button>
          <button
            onClick={exportMonthlyPDF}
            disabled={!report}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download size={13} /> Download P&amp;L PDF
          </button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Calendar size={15} className="text-amber-600" /> Period:
          </span>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold outline-none"
          >
            {yearsOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold outline-none"
          >
            {MONTHS.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {availableMonths.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 font-medium mr-1">Active Months:</span>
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
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    selected
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
        <p className="py-16 text-center text-xs text-slate-400">Compiling monthly report...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between items-center text-slate-500 text-[11px] font-semibold uppercase">
                <span>Monthly Revenue</span>
                <DollarSign size={16} className="text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {formatCurrency(s.totalRevenue, 0)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {s.totalOrders} orders • {s.unitsSold} units
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between items-center text-slate-500 text-[11px] font-semibold uppercase">
                <span>Total Expenses</span>
                <Receipt size={16} className="text-red-500" />
              </div>
              <p className="text-2xl font-bold text-red-600 mt-1 tabular-nums">
                {formatCurrency(s.totalExpenses, 0)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Stock: {formatCurrency(s.purchaseCosts, 0)} • OpEx: {formatCurrency(s.operatingExpenses, 0)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between items-center text-slate-500 text-[11px] font-semibold uppercase">
                <span>Net {isProfit ? 'Profit' : 'Loss'}</span>
                {isProfit ? <TrendingUp size={16} className="text-emerald-600" /> : <TrendingDown size={16} className="text-red-600" />}
              </div>
              <p className={`text-2xl font-bold mt-1 tabular-nums ${isProfit ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatCurrency(s.netProfit, 0)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Discounts: {formatCurrency(s.totalDiscounts, 0)}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between items-center text-slate-500 text-[11px] font-semibold uppercase">
                <span>Profit Margin</span>
                <Percent size={16} className="text-amber-600" />
              </div>
              <p className={`text-2xl font-bold mt-1 tabular-nums ${s.profitMarginPercent >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
                {s.profitMarginPercent}%
              </p>
              <p className="text-xs text-slate-500 mt-1">Avg ticket: {formatCurrency(s.avgOrderValue, 0)}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              {year} Revenue vs Expenses vs Profit (12 Months)
            </h3>
            <div className="w-full h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#e2e8f0', borderRadius: '10px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="revenue" name="Revenue" fill="#d97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="totalExpenses" name="Total Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Expense Breakdown ({report.period.label})
              </h3>
              {report.expenseBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 py-6">No expenses logged in this month.</p>
              ) : (
                <div className="space-y-3">
                  {report.expenseBreakdown.map((item, idx) => {
                    const pct = s.totalExpenses > 0 ? Math.round((item.amount / s.totalExpenses) * 100) : 0;
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-slate-800">
                            {item.category}{' '}
                            <span className="text-slate-400 font-normal">
                              ({item.type === 'purchase' ? 'Stock' : 'Operating'} • {item.entries})
                            </span>
                          </span>
                          <span className="font-bold text-red-600 tabular-nums">
                            {formatCurrency(item.amount, 0)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.type === 'purchase' ? 'bg-sky-500' : 'bg-rose-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Top Items ({report.period.label})
              </h3>
              {report.topProducts.length === 0 ? (
                <p className="text-xs text-slate-400 py-6">No item sales in this month.</p>
              ) : (
                <div className="space-y-2">
                  {report.topProducts.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center bg-slate-50 border border-slate-100 rounded-lg px-3.5 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-slate-500">
                          {p.category} • {p.units_sold} sold
                        </p>
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums">{formatCurrency(p.revenue, 0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Daily P&amp;L Ledger ({report.period.label})</h3>
            </div>
            {report.dailyBreakdown.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No entries recorded in this month.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-3 text-center">Orders</th>
                      <th className="py-2.5 px-3 text-right">Revenue</th>
                      <th className="py-2.5 px-3 text-right">Purchases</th>
                      <th className="py-2.5 px-3 text-right">OpEx</th>
                      <th className="py-2.5 px-3 text-right">Total Expenses</th>
                      <th className="py-2.5 px-4 text-right">Net Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.dailyBreakdown.map((d) => (
                      <tr key={d.date} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{d.date}</td>
                        <td className="py-2.5 px-3 text-center text-slate-700">{d.orders}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-amber-700 tabular-nums">
                          {formatCurrency(d.revenue, 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-sky-700 tabular-nums">
                          {formatCurrency(d.purchases, 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-600 tabular-nums">
                          {formatCurrency(d.operatingExpenses, 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-red-600 tabular-nums">
                          {formatCurrency(d.totalExpenses, 0)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-bold tabular-nums ${
                            d.profit >= 0 ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {formatCurrency(d.profit, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default MonthlyReport;
