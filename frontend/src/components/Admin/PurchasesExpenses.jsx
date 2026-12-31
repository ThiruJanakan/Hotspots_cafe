import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Receipt,
  Plus,
  Edit2,
  Trash2,
  RotateCcw,
  Archive,
  Search,
  X,
  PackagePlus,
  AlertTriangle,
  Download
} from 'lucide-react';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { loadPdfTools } from '../../utils/pdfExport';
import { useUI } from '../Common/UIContext';

const PURCHASE_CATEGORIES = ['Ingredients', 'Dairy & Mixes', 'Packaging', 'Beverage Stock', 'Equipment', 'Other'];
const EXPENSE_CATEGORIES = ['Rent', 'Utilities', 'Salaries', 'Marketing', 'Maintenance', 'Supplies', 'Transport', 'Other'];

const PurchasesExpenses = ({ defaultTab = 'purchases' }) => {
  const { notify, confirmAction } = useUI();
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [purchases, setPurchases] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [catalogItems, setCatalogItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [monthFilter, setMonthFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [purchaseForm, setPurchaseForm] = useState({
    product_id: '',
    item_name: '',
    category: 'Ingredients',
    supplier_name: '',
    quantity: '',
    unit: 'pcs',
    unit_price: '',
    purchase_date: getTodayDateStr(),
    payment_method: 'cash',
    notes: '',
    save_to_catalog: true
  });

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    category: 'Utilities',
    amount: '',
    expense_date: getTodayDateStr(),
    vendor: '',
    payment_method: 'cash',
    notes: ''
  });

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (monthFilter) qs.set('month', monthFilter);
      if (search.trim()) qs.set('search', search.trim());
      if (showArchived) qs.set('includeDeleted', 'true');
      const queryStr = qs.toString() ? `?${qs.toString()}` : '';

      const [purchData, expData, prodsData] = await Promise.all([
        apiRequest(`/purchases${queryStr}`),
        apiRequest(`/expenses${queryStr}`),
        apiRequest('/products')
      ]);

      setPurchases(Array.isArray(purchData) ? purchData : []);
      setExpenses(Array.isArray(expData) ? expData : []);
      setCatalogItems(Array.isArray(prodsData) ? prodsData : []);
    } catch (error) {
      notify.error(error.message || 'Failed to load purchases & expenses.');
    } finally {
      setLoading(false);
    }
  }, [monthFilter, search, showArchived, notify]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const lowStockItems = catalogItems.filter(
    (item) => Number(item.min_stock_level) > 0 && Number(item.stock_quantity) <= Number(item.min_stock_level)
  );

  const openNewPurchase = () => {
    setEditingPurchase(null);
    setPurchaseForm({
      product_id: '',
      item_name: '',
      category: 'Ingredients',
      supplier_name: '',
      quantity: '',
      unit: 'pcs',
      unit_price: '',
      purchase_date: getTodayDateStr(),
      payment_method: 'cash',
      notes: '',
      save_to_catalog: true
    });
    setPurchaseModalOpen(true);
  };

  const openRestockForItem = (prod) => {
    setEditingPurchase(null);
    setPurchaseForm({
      product_id: String(prod.id),
      item_name: prod.name,
      category: 'Ingredients',
      supplier_name: '',
      quantity: '',
      unit: prod.unit || 'pcs',
      unit_price: Number(prod.cost_price) > 0 ? String(prod.cost_price) : '',
      purchase_date: getTodayDateStr(),
      payment_method: 'cash',
      notes: `Restock (low stock: ${prod.stock_quantity} ${prod.unit})`,
      save_to_catalog: false
    });
    setPurchaseModalOpen(true);
  };

  const openEditPurchase = (p) => {
    setEditingPurchase(p);
    setPurchaseForm({
      product_id: p.product_id ? String(p.product_id) : '',
      item_name: p.item_name || '',
      category: p.category || 'Ingredients',
      supplier_name: p.supplier_name || '',
      quantity: String(p.quantity ?? ''),
      unit: p.unit || 'pcs',
      unit_price: String(p.unit_price ?? ''),
      purchase_date: p.purchase_date || getTodayDateStr(),
      payment_method: p.payment_method || 'cash',
      notes: p.notes || '',
      save_to_catalog: false
    });
    setPurchaseModalOpen(true);
  };

  const handleCatalogPick = (prodId) => {
    const prod = catalogItems.find((i) => String(i.id) === String(prodId));
    if (prod) {
      setPurchaseForm((prev) => ({
        ...prev,
        product_id: String(prod.id),
        item_name: prod.name,
        unit: prod.unit || prev.unit,
        unit_price: Number(prod.cost_price) > 0 ? String(prod.cost_price) : prev.unit_price,
        save_to_catalog: false
      }));
    } else {
      setPurchaseForm((prev) => ({ ...prev, product_id: '' }));
    }
  };

  const handleSavePurchase = async (e) => {
    e.preventDefault();
    const name = purchaseForm.item_name.trim();
    const qty = Number(purchaseForm.quantity);
    const unitPrice = Number(purchaseForm.unit_price);

    if (name.length < 2) return notify.error('Purchased item name must be at least 2 characters.');
    if (!Number.isFinite(qty) || qty <= 0) return notify.error('Quantity must be greater than 0.');
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return notify.error('Unit price cannot be negative.');
    if (!purchaseForm.purchase_date) return notify.error('Purchase date is required.');

    setSubmitting(true);
    try {
      const payload = {
        product_id: purchaseForm.product_id ? Number(purchaseForm.product_id) : null,
        item_name: name,
        category: purchaseForm.category,
        supplier_name: purchaseForm.supplier_name.trim() || null,
        quantity: qty,
        unit: purchaseForm.unit.trim() || 'pcs',
        unit_price: unitPrice,
        purchase_date: purchaseForm.purchase_date,
        payment_method: purchaseForm.payment_method,
        notes: purchaseForm.notes.trim() || null,
        save_to_catalog: Boolean(purchaseForm.save_to_catalog && !purchaseForm.product_id)
      };

      if (editingPurchase) {
        await apiRequest(`/purchases/${editingPurchase.id}`, { method: 'PUT', body: payload });
        notify.success('Purchase record updated.');
      } else {
        await apiRequest('/purchases', { method: 'POST', body: payload });
        notify.success(`Recorded purchase of "${name}".`);
      }
      setPurchaseModalOpen(false);
      fetchData();
    } catch (error) {
      notify.error(error.message || 'Failed to save purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSoftDeletePurchase = async (p) => {
    const ok = await confirmAction({
      title: 'Archive Purchase Record?',
      message: `Archive "${p.item_name}" (${formatCurrency(p.total_amount, 0)})? You can restore it anytime.`,
      confirmLabel: 'Archive',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/purchases/${p.id}`, { method: 'DELETE' });
      notify.success('Purchase archived.');
      fetchData();
    } catch (error) {
      notify.error(error.message || 'Failed to archive purchase.');
    }
  };

  const handleRestorePurchase = async (p) => {
    try {
      await apiRequest(`/purchases/${p.id}/restore`, { method: 'PATCH' });
      notify.success('Purchase restored.');
      fetchData();
    } catch (error) {
      notify.error(error.message || 'Failed to restore purchase.');
    }
  };

  const openNewExpense = () => {
    setEditingExpense(null);
    setExpenseForm({
      title: '',
      category: 'Utilities',
      amount: '',
      expense_date: getTodayDateStr(),
      vendor: '',
      payment_method: 'cash',
      notes: ''
    });
    setExpenseModalOpen(true);
  };

  const openEditExpense = (ex) => {
    setEditingExpense(ex);
    setExpenseForm({
      title: ex.title || '',
      category: ex.category || 'Other',
      amount: String(ex.amount ?? ''),
      expense_date: ex.expense_date || getTodayDateStr(),
      vendor: ex.vendor || '',
      payment_method: ex.payment_method || 'cash',
      notes: ex.notes || ''
    });
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const title = expenseForm.title.trim();
    const amount = Number(expenseForm.amount);
    if (title.length < 2) return notify.error('Expense title must be at least 2 characters.');
    if (!Number.isFinite(amount) || amount <= 0) return notify.error('Expense amount must be greater than 0.');
    if (!expenseForm.expense_date) return notify.error('Expense date is required.');

    setSubmitting(true);
    try {
      const payload = {
        title,
        category: expenseForm.category,
        amount,
        expense_date: expenseForm.expense_date,
        vendor: expenseForm.vendor.trim() || null,
        payment_method: expenseForm.payment_method,
        notes: expenseForm.notes.trim() || null
      };

      if (editingExpense) {
        await apiRequest(`/expenses/${editingExpense.id}`, { method: 'PUT', body: payload });
        notify.success('Expense updated.');
      } else {
        await apiRequest('/expenses', { method: 'POST', body: payload });
        notify.success(`Expense "${title}" recorded.`);
      }
      setExpenseModalOpen(false);
      fetchData();
    } catch (error) {
      notify.error(error.message || 'Failed to save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSoftDeleteExpense = async (ex) => {
    const ok = await confirmAction({
      title: 'Archive Expense?',
      message: `Archive "${ex.title}" (${formatCurrency(ex.amount, 0)})? You can restore it anytime.`,
      confirmLabel: 'Archive',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/expenses/${ex.id}`, { method: 'DELETE' });
      notify.success('Expense archived.');
      fetchData();
    } catch (error) {
      notify.error(error.message || 'Failed to archive expense.');
    }
  };

  const handleRestoreExpense = async (ex) => {
    try {
      await apiRequest(`/expenses/${ex.id}/restore`, { method: 'PATCH' });
      notify.success('Expense restored.');
      fetchData();
    } catch (error) {
      notify.error(error.message || 'Failed to restore expense.');
    }
  };

  const exportCurrentPDF = async () => {
    const { jsPDF, autoTable } = await loadPdfTools();
    const doc = new jsPDF();
    if (activeTab === 'purchases') {
      const rows = purchases.filter((p) => !p.deleted_at);
      doc.setFontSize(18);
      doc.text('MR. SHAKERS — STOCK PURCHASES', 14, 20);
      autoTable(doc, {
        startY: 30,
        head: [['Date', 'Item', 'Category', 'Supplier', 'Qty', 'Unit Cost', 'Total']],
        body: rows.map((p) => [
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
      doc.save(`mr-shakers-stock-purchases-${getTodayDateStr()}.pdf`);
    } else {
      const rows = expenses.filter((e) => !e.deleted_at);
      doc.setFontSize(18);
      doc.text('MR. SHAKERS — OPERATING EXPENSES', 14, 20);
      autoTable(doc, {
        startY: 30,
        head: [['Date', 'Title', 'Category', 'Vendor', 'Method', 'Amount']],
        body: rows.map((e) => [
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
      doc.save(`mr-shakers-expenses-${getTodayDateStr()}.pdf`);
    }
  };

  const activePurchaseTotal = purchases
    .filter((p) => !p.deleted_at)
    .reduce((sum, p) => sum + Number(p.total_amount || 0), 0);
  const activeExpenseTotal = expenses
    .filter((e) => !e.deleted_at)
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Stock Purchases &amp; Operating Expenses</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track purchased items and shop expenses feeding weekly &amp; monthly profit reports
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCurrentPDF}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download size={14} /> Export PDF
          </button>
          <button
            onClick={openNewPurchase}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5"
          >
            <PackagePlus size={14} /> New Purchase
          </button>
          <button
            onClick={openNewExpense}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus size={14} /> New Expense
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold uppercase text-slate-500 block">Stock Purchases Total</span>
          <p className="text-2xl font-bold text-sky-700 mt-1 tabular-nums">
            {formatCurrency(activePurchaseTotal, 0)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold uppercase text-slate-500 block">Operating Expenses Total</span>
          <p className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
            {formatCurrency(activeExpenseTotal, 0)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold uppercase text-slate-500 block">Combined Total Outflow</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatCurrency(activePurchaseTotal + activeExpenseTotal, 0)}
          </p>
        </div>
      </div>

      {/* Low Stock Alert Strip */}
      {activeTab === 'purchases' && lowStockItems.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-900 text-xs font-bold">
            <AlertTriangle size={15} className="text-amber-600" />
            Low Stock Alerts ({lowStockItems.length} items)
          </div>
          <div className="flex flex-wrap gap-2">
            {lowStockItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2.5 bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-slate-900">{item.name}</span>
                <span className="text-amber-700 font-medium">
                  {Number(item.stock_quantity)} / min {Number(item.min_stock_level)} {item.unit}
                </span>
                <button
                  onClick={() => openRestockForItem(item)}
                  className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-[11px]"
                >
                  Restock
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('purchases')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeTab === 'purchases' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag size={13} /> Stock Purchases ({purchases.length})
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeTab === 'expenses' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt size={13} /> Operating Expenses ({expenses.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
          <div className="relative min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, vendor, category..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs outline-none focus:border-amber-500"
            />
          </div>
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs outline-none"
          />
          {monthFilter && (
            <button onClick={() => setMonthFilter('')} className="text-xs font-semibold text-slate-500 hover:text-slate-800">
              Clear
            </button>
          )}
          <button
            onClick={() => setShowArchived((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
              showArchived
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Archive size={13} /> {showArchived ? 'Archived On' : 'Show Archived'}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <p className="py-12 text-center text-xs text-slate-400">Loading records...</p>
        ) : activeTab === 'purchases' ? (
          purchases.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No purchased items logged for this filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-3">Purchased Item</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Supplier</th>
                    <th className="py-3 px-3 text-center">Qty</th>
                    <th className="py-3 px-3 text-right">Unit Cost</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchases.map((p) => (
                    <tr key={p.id} className={p.deleted_at ? 'bg-amber-50/40 opacity-70' : 'hover:bg-slate-50'}>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{p.purchase_date}</td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-900 block">{p.item_name}</span>
                        {p.deleted_at && <span className="text-[10px] text-amber-700 font-semibold uppercase">Archived</span>}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{p.category}</td>
                      <td className="py-3 px-3 text-slate-500">{p.supplier_name || '—'}</td>
                      <td className="py-3 px-3 text-center text-slate-700">
                        {Number(p.quantity)} {p.unit}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-600 tabular-nums">
                        {formatCurrency(p.unit_price, 0)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-sky-700 tabular-nums">
                        {formatCurrency(p.total_amount, 0)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1.5">
                          {!p.deleted_at ? (
                            <>
                              <button
                                onClick={() => openEditPurchase(p)}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                onClick={() => handleSoftDeletePurchase(p)}
                                className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleRestorePurchase(p)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1"
                            >
                              <RotateCcw size={12} /> Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : expenses.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No operating expenses logged for this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-3">Title</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Vendor</th>
                  <th className="py-3 px-3">Method</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((ex) => (
                  <tr key={ex.id} className={ex.deleted_at ? 'bg-amber-50/40 opacity-70' : 'hover:bg-slate-50'}>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{ex.expense_date}</td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-900 block">{ex.title}</span>
                      {ex.deleted_at && <span className="text-[10px] text-amber-700 font-semibold uppercase">Archived</span>}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{ex.category}</td>
                    <td className="py-3 px-3 text-slate-500">{ex.vendor || '—'}</td>
                    <td className="py-3 px-3 uppercase text-[11px] text-slate-500">{ex.payment_method}</td>
                    <td className="py-3 px-3 text-right font-bold text-rose-600 tabular-nums">
                      {formatCurrency(ex.amount, 0)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1.5">
                        {!ex.deleted_at ? (
                          <>
                            <button
                              onClick={() => openEditExpense(ex)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleSoftDeleteExpense(ex)}
                              className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleRestoreExpense(ex)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1"
                          >
                            <RotateCcw size={12} /> Restore
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Purchase Modal */}
      {purchaseModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div onClick={() => setPurchaseModalOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200 mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingPurchase ? 'Edit Stock Purchase' : 'Log New Purchased Item'}
              </h3>
              <button onClick={() => setPurchaseModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSavePurchase} className="space-y-4">
              {!editingPurchase && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Link Catalog Item (Optional)
                  </label>
                  <select
                    value={purchaseForm.product_id}
                    onChange={(e) => handleCatalogPick(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  >
                    <option value="">-- Enter New Purchased Item --</option>
                    {catalogItems.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.item_type})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name *</label>
                  <input
                    type="text"
                    value={purchaseForm.item_name}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, item_name: e.target.value })}
                    placeholder="e.g. Fresh Milk / Cups"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={purchaseForm.category}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  >
                    {PURCHASE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={purchaseForm.quantity}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={purchaseForm.unit}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, unit: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Cost (Rs.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={purchaseForm.unit_price}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, unit_price: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-600">Calculated Total</span>
                <span className="text-base font-bold text-slate-900 tabular-nums">
                  {formatCurrency((Number(purchaseForm.quantity) || 0) * (Number(purchaseForm.unit_price) || 0), 0)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Date *</label>
                  <input
                    type="date"
                    value={purchaseForm.purchase_date}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, purchase_date: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
                  <input
                    type="text"
                    value={purchaseForm.supplier_name}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, supplier_name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
                  <select
                    value={purchaseForm.payment_method}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, payment_method: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  >
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="credit">Credit</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={purchaseForm.notes}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                />
              </div>

              {!editingPurchase && !purchaseForm.product_id && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={purchaseForm.save_to_catalog}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, save_to_catalog: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                  Also save as reusable Purchase Item in Item Master
                </label>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPurchaseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div onClick={() => setExpenseModalOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200 mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingExpense ? 'Edit Operating Expense' : 'Record Operating Expense'}
              </h3>
              <button onClick={() => setExpenseModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Title *</label>
                <input
                  type="text"
                  value={expenseForm.title}
                  onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                  placeholder="e.g. Monthly Electricity Bill"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (Rs.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    value={expenseForm.expense_date}
                    onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor</label>
                  <input
                    type="text"
                    value={expenseForm.vendor}
                    onChange={(e) => setExpenseForm({ ...expenseForm, vendor: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
                  <select
                    value={expenseForm.payment_method}
                    onChange={(e) => setExpenseForm({ ...expenseForm, payment_method: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  >
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="online">Online</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={expenseForm.notes}
                  onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PurchasesExpenses;
