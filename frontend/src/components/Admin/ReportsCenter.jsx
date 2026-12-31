import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  CalendarDays,
  CalendarRange,
  BarChart2,
  ShoppingBag,
  Receipt,
  Package,
  ClipboardList,
  Loader2
} from 'lucide-react';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { loadPdfTools } from '../../utils/pdfExport';
import { useUI } from '../Common/UIContext';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function downloadCSV(filename, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = rows.map((r) => r.map(escapeCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const ReportsCenter = () => {
  const { notify } = useUI();
  const now = new Date();
  const today = getTodayDateStr();

  const [startDate, setStartDate] = useState(`${today.slice(0, 4)}-01-01`);
  const [endDate, setEndDate] = useState(today);
  const [weekAnchor, setWeekAnchor] = useState(today);
  const [monthYear, setMonthYear] = useState(now.getFullYear());
  const [monthNum, setMonthNum] = useState(now.getMonth() + 1);
  const [busyKey, setBusyKey] = useState('');

  const runReport = async (key, fn) => {
    setBusyKey(key);
    try {
      await fn();
      notify.success('Report generated and downloaded.');
    } catch (error) {
      notify.error(error.message || 'Failed to generate report.');
    } finally {
      setBusyKey('');
    }
  };

  const generateDailySalesReport = async (format) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    const data = await apiRequest(`/orders/daily-history?${qs.toString()}`);
    const days = data?.days || [];
    if (days.length === 0) throw new Error('No daily sales found for selected range.');

    if (format === 'csv') {
      downloadCSV(`mr-shakers-daily-sales-${today}.csv`, [
        ['Date', 'Active Orders', 'Cancelled Orders', 'Units Sold', 'Gross Sales', 'Discounts', 'Net Sales', 'Purchases', 'OpEx', 'Net Cashflow'],
        ...days.map((d) => [d.date, d.active_orders, d.cancelled_orders, d.units_sold, d.gross_sales, d.discounts, d.net_sales, d.purchase_cost, d.operating_expense, d.net_cashflow])
      ]);
      return;
    }

    const [{ jsPDF, autoTable }] = await Promise.all([loadPdfTools()]);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — DAILY SALES REPORT', 14, 20);
    autoTable(doc, {
      startY: 30,
      head: [['Date', 'Orders', 'Units', 'Discounts', 'Net Sales', 'Costs', 'Cashflow']],
      body: days.map((d) => [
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
    doc.save(`mr-shakers-daily-sales-${today}.pdf`);
  };

  const generateWeeklyReport = async (format) => {
    const report = await apiRequest(`/analytics/weekly-report?weekStart=${weekAnchor}`);
    const { period, summary, dailyBreakdown } = report;

    if (format === 'csv') {
      downloadCSV(`mr-shakers-weekly-${period.weekStart}.csv`, [
        ['Date', 'Day', 'Orders', 'Units Sold', 'Revenue', 'Stock Purchases', 'Operating Expenses', 'Total Expenses', 'Net Profit'],
        ...dailyBreakdown.map((d) => [d.date, d.dayName, d.orders, d.unitsSold, d.revenue, d.purchases, d.operatingExpenses, d.totalExpenses, d.profit])
      ]);
      return;
    }

    const [{ jsPDF, autoTable }] = await Promise.all([loadPdfTools()]);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`MR. SHAKERS — WEEKLY REPORT (${period.label})`, 14, 20);
    autoTable(doc, {
      startY: 28,
      head: [['Metric', 'Value']],
      body: [
        ['Orders / Units', `${summary.totalOrders} / ${summary.unitsSold}`],
        ['Net Sales Revenue', formatCurrency(summary.totalRevenue, 0)],
        ['Stock Purchases', formatCurrency(summary.purchaseCosts, 0)],
        ['Operating Expenses', formatCurrency(summary.operatingExpenses, 0)],
        ['Net Profit / Loss', formatCurrency(summary.netProfit, 0)],
        ['Margin', `${summary.profitMarginPercent}%`]
      ],
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 9 }
    });
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [['Date', 'Day', 'Orders', 'Revenue', 'Purchases', 'OpEx', 'Profit']],
      body: dailyBreakdown.map((d) => [
        d.date,
        d.dayName,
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
    doc.save(`mr-shakers-weekly-${period.weekStart}.pdf`);
  };

  const generateMonthlyReport = async (format) => {
    const report = await apiRequest(`/analytics/monthly-report?year=${monthYear}&month=${monthNum}`);
    const { period, summary, dailyBreakdown } = report;

    if (format === 'csv') {
      downloadCSV(`mr-shakers-monthly-${period.monthKey}.csv`, [
        ['Date', 'Orders', 'Revenue', 'Stock Purchases', 'Operating Expenses', 'Total Expenses', 'Net Profit'],
        ...dailyBreakdown.map((d) => [d.date, d.orders, d.revenue, d.purchases, d.operatingExpenses, d.totalExpenses, d.profit])
      ]);
      return;
    }

    const [{ jsPDF, autoTable }] = await Promise.all([loadPdfTools()]);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`MR. SHAKERS — MONTHLY P&L (${period.label})`, 14, 20);
    autoTable(doc, {
      startY: 28,
      head: [['Metric', 'Value']],
      body: [
        ['Total Orders / Units', `${summary.totalOrders} / ${summary.unitsSold}`],
        ['Net Revenue', formatCurrency(summary.totalRevenue, 0)],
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
    doc.save(`mr-shakers-monthly-${period.monthKey}.pdf`);
  };

  const generatePurchasesReport = async (format) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    const items = await apiRequest(`/purchases?${qs.toString()}`);
    if (!items.length) throw new Error('No stock purchases found in selected date range.');

    if (format === 'csv') {
      downloadCSV(`mr-shakers-purchases-${today}.csv`, [
        ['Date', 'Item Name', 'Category', 'Supplier', 'Quantity', 'Unit', 'Unit Cost', 'Total Amount', 'Payment Method'],
        ...items.map((p) => [p.purchase_date, p.item_name, p.category, p.supplier_name || '', p.quantity, p.unit, p.unit_price, p.total_amount, p.payment_method])
      ]);
      return;
    }

    const [{ jsPDF, autoTable }] = await Promise.all([loadPdfTools()]);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — STOCK PURCHASES REPORT', 14, 20);
    autoTable(doc, {
      startY: 30,
      head: [['Date', 'Item', 'Category', 'Supplier', 'Qty', 'Unit Cost', 'Total']],
      body: items.map((p) => [
        p.purchase_date,
        p.item_name,
        p.category,
        p.supplier_name || '—',
        `${Number(p.quantity)} ${p.unit}`,
        formatCurrency(p.unit_price, 0),
        formatCurrency(p.total_amount, 0)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 }
    });
    doc.save(`mr-shakers-purchases-${today}.pdf`);
  };

  const generateExpensesReport = async (format) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    const items = await apiRequest(`/expenses?${qs.toString()}`);
    if (!items.length) throw new Error('No operating expenses found in selected date range.');

    if (format === 'csv') {
      downloadCSV(`mr-shakers-expenses-${today}.csv`, [
        ['Date', 'Title', 'Category', 'Vendor', 'Payment Method', 'Amount', 'Notes'],
        ...items.map((e) => [e.expense_date, e.title, e.category, e.vendor || '', e.payment_method, e.amount, e.notes || ''])
      ]);
      return;
    }

    const [{ jsPDF, autoTable }] = await Promise.all([loadPdfTools()]);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — OPERATING EXPENSES REPORT', 14, 20);
    autoTable(doc, {
      startY: 30,
      head: [['Date', 'Title', 'Category', 'Vendor', 'Method', 'Amount']],
      body: items.map((e) => [
        e.expense_date,
        e.title,
        e.category,
        e.vendor || '—',
        e.payment_method,
        formatCurrency(e.amount, 0)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 }
    });
    doc.save(`mr-shakers-expenses-${today}.pdf`);
  };

  const generateItemCatalogReport = async (format) => {
    const items = await apiRequest('/products');
    if (!items.length) throw new Error('No items found in catalog.');

    if (format === 'csv') {
      downloadCSV(`mr-shakers-item-catalog-${today}.csv`, [
        ['ID', 'Name', 'Type', 'Category', 'Selling Price', 'Cost Price', 'Stock Qty', 'Unit', 'Available'],
        ...items.map((i) => [i.id, i.name, i.item_type, i.category_name || 'Uncategorized', i.price, i.cost_price, i.stock_quantity, i.unit, i.is_available ? 'Yes' : 'No'])
      ]);
      return;
    }

    const [{ jsPDF, autoTable }] = await Promise.all([loadPdfTools()]);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — ITEM MASTER CATALOG', 14, 20);
    autoTable(doc, {
      startY: 30,
      head: [['Item', 'Type', 'Category', 'Sell Price', 'Cost Price', 'Stock', 'Status']],
      body: items.map((i) => [
        i.name,
        i.item_type,
        i.category_name || 'Uncategorized',
        formatCurrency(i.price, 0),
        formatCurrency(i.cost_price, 0),
        `${Number(i.stock_quantity)} ${i.unit}`,
        i.is_available ? 'Active' : 'Unavailable'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 }
    });
    doc.save(`mr-shakers-item-catalog-${today}.pdf`);
  };

  const generateFullOrdersAudit = async () => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    const detailedOrders = await apiRequest(`/orders/detailed?${qs.toString()}`);
    if (!detailedOrders.length) throw new Error('No orders found in selected date range.');

    const [{ jsPDF, autoTable }] = await Promise.all([loadPdfTools()]);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — FULL ORDER TRANSACTION ARCHIVE', 14, 20);
    const body = [];
    detailedOrders.forEach((order) => {
      body.push([
        { content: `#ORD-${String(order.id).padStart(3, '0')}`, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
        { content: `${order.order_date} (${order.payment_method})`, styles: { fillColor: [241, 245, 249] } },
        { content: `Total: ${formatCurrency(order.total_price, 0)}`, colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: [241, 245, 249] } }
      ]);
      order.items.forEach((it) => {
        body.push([
          `  • ${it.name}`,
          `Qty: ${it.quantity}`,
          formatCurrency(it.unit_price, 0),
          formatCurrency(it.quantity * it.unit_price, 0)
        ]);
      });
    });

    autoTable(doc, { startY: 30, body, theme: 'plain', styles: { fontSize: 8.5 } });
    doc.save(`mr-shakers-orders-audit-${today}.pdf`);
  };

  const reportCards = [
    {
      key: 'daily',
      title: 'Daily Sales History Report',
      desc: 'Day-by-day orders, units sold, net sales, costs & net cashflow.',
      icon: CalendarDays,
      onPdf: () => runReport('daily-pdf', () => generateDailySalesReport('pdf')),
      onCsv: () => runReport('daily-csv', () => generateDailySalesReport('csv'))
    },
    {
      key: 'weekly',
      title: 'Weekly Performance Report',
      desc: `Mon–Sun summary, daily breakdown & expenses for week of ${weekAnchor}.`,
      icon: CalendarRange,
      onPdf: () => runReport('weekly-pdf', () => generateWeeklyReport('pdf')),
      onCsv: () => runReport('weekly-csv', () => generateWeeklyReport('csv'))
    },
    {
      key: 'monthly',
      title: 'Monthly Profit & Loss Report',
      desc: `Revenue, stock purchases, expenses & margin for ${MONTHS[monthNum - 1]} ${monthYear}.`,
      icon: BarChart2,
      onPdf: () => runReport('monthly-pdf', () => generateMonthlyReport('pdf')),
      onCsv: () => runReport('monthly-csv', () => generateMonthlyReport('csv'))
    },
    {
      key: 'purchases',
      title: 'Stock Purchases Report',
      desc: 'Itemized stock intakes, suppliers, quantities & unit costs.',
      icon: ShoppingBag,
      onPdf: () => runReport('purchases-pdf', () => generatePurchasesReport('pdf')),
      onCsv: () => runReport('purchases-csv', () => generatePurchasesReport('csv'))
    },
    {
      key: 'expenses',
      title: 'Operating Expenses Report',
      desc: 'Rent, utilities, salaries & vendor outflows in date range.',
      icon: Receipt,
      onPdf: () => runReport('expenses-pdf', () => generateExpensesReport('pdf')),
      onCsv: () => runReport('expenses-csv', () => generateExpensesReport('csv'))
    },
    {
      key: 'catalog',
      title: 'Item Master Catalog',
      desc: 'Complete active item list with prices, cost prices & stock levels.',
      icon: Package,
      onPdf: () => runReport('catalog-pdf', () => generateItemCatalogReport('pdf')),
      onCsv: () => runReport('catalog-csv', () => generateItemCatalogReport('csv'))
    },
    {
      key: 'orders-audit',
      title: 'Full Transactional Order Audit',
      desc: 'Line-by-line itemized order archive for accounting.',
      icon: ClipboardList,
      onPdf: () => runReport('orders-pdf', generateFullOrdersAudit),
      onCsv: null
    }
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Report Generator</h2>
        <p className="text-xs text-slate-500">Export PDF statements and CSV spreadsheets across all store modules</p>
      </div>

      {/* Parameter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <span className="text-[11px] font-semibold text-slate-600 block mb-1.5">
            Date Range (Daily / Purchases / Expenses / Audit)
          </span>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
            />
          </div>
        </div>

        <div>
          <span className="text-[11px] font-semibold text-slate-600 block mb-1.5">
            Weekly Report Date (Any Day in Week)
          </span>
          <input
            type="date"
            value={weekAnchor}
            onChange={(e) => setWeekAnchor(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
          />
        </div>

        <div>
          <span className="text-[11px] font-semibold text-slate-600 block mb-1.5">Monthly P&amp;L Period</span>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="2000"
              max="2100"
              value={monthYear}
              onChange={(e) => setMonthYear(Number(e.target.value))}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
            />
            <select
              value={monthNum}
              onChange={(e) => setMonthNum(Number(e.target.value))}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {reportCards.map((card) => (
          <div
            key={card.key}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 shadow-2xs"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mb-3">
                <card.icon size={19} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">{card.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{card.desc}</p>
            </div>

            <div className="flex gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={card.onPdf}
                disabled={Boolean(busyKey)}
                className="flex-1 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {busyKey === `${card.key}-pdf` ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                PDF
              </button>
              {card.onCsv && (
                <button
                  onClick={card.onCsv}
                  disabled={Boolean(busyKey)}
                  className="flex-1 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {busyKey === `${card.key}-csv` ? <Loader2 size={13} className="animate-spin" /> : <FileSpreadsheet size={13} />}
                  CSV
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ReportsCenter;
