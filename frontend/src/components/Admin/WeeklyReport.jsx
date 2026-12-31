import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { loadPdfTools } from '../../utils/pdfExport';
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
  const autoSelectedRef = useRef(false);
  const requestSeqRef = useRef(0);

  const fetchReport = useCallback(async (targetDate) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const data = await apiRequest(`/analytics/weekly-report?weekStart=${targetDate}`);
      if (seq !== requestSeqRef.current) return;
      if (
        !autoSelectedRef.current &&
        data?.summary?.totalOrders === 0 &&
        data?.summary?.totalExpenses === 0 &&
        Array.isArray(data?.availableWeeks) &&
        data.availableWeeks.length > 0
      ) {
        autoSelectedRef.current = true;
        const latestWeekStart = data.availableWeeks[0].weekStart;
        if (latestWeekStart !== data.period.weekStart) {
          setAnchorDate(latestWeekStart);
          return;
        }
      }
      autoSelectedRef.current = true;
      setReport(data);
    } catch (error) {
      if (seq === requestSeqRef.current) {
        notify.error(error.message || 'Failed to load weekly report.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [notify]);

  useEffect(() => {
    fetchReport(anchorDate);
  }, [anchorDate, fetchReport]);

  const exportWeeklyPDF = async () => {
    if (!report) return;
    const { jsPDF, autoTable } = await loadPdfTools();
    const doc = new jsPDF();
    const { period, summary, dailyBreakdown } = report;

    doc.setFontSize(18);
    doc.text(`MR. SHAKERS — WEEKLY REPORT (${period.label})`, 14, 20);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

    autoTable(doc, {
      startY: 34,
      head: [['Weekly Metric', 'Value']],
      body: [
        ['Total Orders / Units', `${summary.totalOrders} / ${summary.unitsSold}`],
        ['Net Sales Revenue', formatCurrency(summary.totalRevenue, 0)],
        ['Stock Purchases', formatCurrency(summary.purchaseCosts, 0)],
        ['Operating Expenses', formatCurrency(summary.operatingExpenses, 0)],
        ['Total Expenses', formatCurrency(summary.totalExpenses, 0)],
        ['Net Profit / Loss', formatCurrency(summary.netProfit, 0)],
        ['Profit Margin', `${summary.profitMarginPercent}%`]
      ],
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 9 }
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [['Date', 'Day', 'Orders', 'Units', 'Revenue', 'Purchases', 'OpEx', 'Profit']],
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
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 }
    });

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
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Weekly Report (Mon – Sun)</h2>
          <p className="text-xs text-slate-500">7-day sales, stock purchases, expenses &amp; week-over-week profit</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={exportWeeklyCSV}
            disabled={!report}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet size={13} /> CSV
          </button>
          <button
            onClick={exportWeeklyPDF}
            disabled={!report}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download size={13} /> Weekly PDF
          </button>
        </div>
      </div>

      {/* Week Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <CalendarRange size={15} className="text-amber-600" /> Week:
          </span>
          <button
            onClick={() => setAnchorDate(shiftDateStr(report?.period?.weekStart || anchorDate, -7))}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
          >
            <ChevronLeft size={15} />
          </button>
          <input
            type="date"
            value={report?.period?.weekStart || anchorDate}
            onChange={(e) => e.target.value && setAnchorDate(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none"
          />
          <button
            onClick={() => setAnchorDate(shiftDateStr(report?.period?.weekStart || anchorDate, 7))}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
          >
            <ChevronRight size={15} />
          </button>
          {report?.period && (
            <span className="text-xs font-semibold text-slate-600 ml-1">
              ({report.period.weekStart} → {report.period.weekEnd})
            </span>
          )}
        </div>

        {report?.availableWeeks?.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 font-medium mr-1">Active Weeks:</span>
            {report.availableWeeks.slice(0, 4).map((w) => {
              const selected = w.weekStart === report.period.weekStart;
              return (
                <button
                  key={w.weekStart}
                  onClick={() => setAnchorDate(w.weekStart)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    selected
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
        <p className="py-16 text-center text-xs text-slate-400">Compiling weekly report...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between items-center text-slate-500 text-[11px] font-semibold uppercase">
                <span>Weekly Revenue</span>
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
                <span>Weekly Expenses</span>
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
                <span>Weekly Net {isProfit ? 'Profit' : 'Loss'}</span>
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
              <p className="text-xs text-slate-500 mt-1">Avg order: {formatCurrency(s.avgOrderValue, 0)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">7-Day Breakdown (Mon – Sun)</h3>
              <div className="w-full h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.dailyBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="dayName" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#e2e8f0', borderRadius: '10px', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="revenue" name="Revenue" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="totalExpenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">8-Week Trend</h3>
              <div className="w-full h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.weeklyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" stroke="#64748b" fontSize={10} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#e2e8f0', borderRadius: '10px', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="revenue" name="Revenue" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="totalExpenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="profit" name="Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Day-by-Day Weekly Ledger</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                    <th className="py-2.5 px-4">Day</th>
                    <th className="py-2.5 px-3 text-center">Orders</th>
                    <th className="py-2.5 px-3 text-center">Units</th>
                    <th className="py-2.5 px-3 text-right">Revenue</th>
                    <th className="py-2.5 px-3 text-right">Purchases</th>
                    <th className="py-2.5 px-3 text-right">OpEx</th>
                    <th className="py-2.5 px-4 text-right">Net Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.dailyBreakdown.map((d) => (
                    <tr key={d.date} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        {d.dayName} <span className="text-slate-400 font-normal ml-1">{d.date}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-700">{d.orders}</td>
                      <td className="py-2.5 px-3 text-center text-slate-700">{d.unitsSold}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-amber-700 tabular-nums">
                        {formatCurrency(d.revenue, 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-sky-700 tabular-nums">
                        {formatCurrency(d.purchases, 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-rose-600 tabular-nums">
                        {formatCurrency(d.operatingExpenses, 0)}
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
          </div>
        </>
      )}
    </div>
  );
};

export default WeeklyReport;
