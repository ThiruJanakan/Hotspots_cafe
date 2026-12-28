import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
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

  // Purchase modal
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

  // Expense modal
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
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const lowStockItems = catalogItems.filter(
    (item) => Number(item.min_stock_level) > 0 && Number(item.stock_quantity) <= Number(item.min_stock_level)
  );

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

  const exportCurrentPDF = () => {
    const doc = new jsPDF();
    if (activeTab === 'purchases') {
      const rows = purchases.filter((p) => !p.deleted_at);
      doc.setFontSize(20);
      doc.setTextColor(184, 150, 87);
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
        headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0] },
        styles: { fontSize: 8.5 }
      });
      doc.save(`mr-shakers-stock-purchases-${getTodayDateStr()}.pdf`);
    } else {
      const rows = expenses.filter((e) => !e.deleted_at);
      doc.setFontSize(20);
      doc.setTextColor(184, 150, 87);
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
        headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0] },
        styles: { fontSize: 8.5 }
      });
      doc.save(`mr-shakers-expenses-${getTodayDateStr()}.pdf`);
    }
  };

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
        notify.success('Purchased item updated.');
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
      message: `Archive "${p.item_name}" (${formatCurrency(p.total_amount, 0)})? It will be excluded from active reports and can be restored anytime.`,
      confirmLabel: 'Archive',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/purchases/${p.id}`, { method: 'DELETE' });
      notify.success('Purchase record archived.');
      fetchData();
    } catch (error) {
      notify.error(error.message || 'Failed to archive purchase.');
    }
  };

  const handleRestorePurchase = async (p) => {
    try {
      await apiRequest(`/purchases/${p.id}/restore`, { method: 'PATCH' });
      notify.success('Purchase record restored.');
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

  const activePurchaseTotal = purchases
    .filter((p) => !p.deleted_at)
    .reduce((sum, p) => sum + Number(p.total_amount || 0), 0);
  const activeExpenseTotal = expenses
    .filter((e) => !e.deleted_at)
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  return (
    <div className="space-y-8 pb-24 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-end gap-6">
        <div>
          <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.5em] block mb-2">
            Procurement & Outflows
          </span>
          <h1 className="text-4xl md:text-5xl font-serif font-black italic text-white uppercase tracking-tighter leading-none">
            Purchases & <span className="text-gold-vibrant not-italic">Expenses.</span>
          </h1>
          <p className="text-white/40 text-xs uppercase tracking-[0.25em] mt-2">
            Log new purchased items & operating expenses feeding your Monthly P&L Report
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportCurrentPDF}
            className="px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white/75 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2"
          >
            <Download size={15} /> Export PDF
          </button>
          <button
            onClick={openNewPurchase}
            className="px-6 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:brightness-110 gold-glow"
          >
            <PackagePlus size={16} /> Add Purchased Item
          </button>
          <button
            onClick={openNewExpense}
            className="px-6 py-3.5 rounded-2xl bg-white/5 border border-white/15 text-white hover:bg-white/10 text-[10px] font-black uppercase tracking-widest flex items-center gap-2"
          >
            <Plus size={16} /> Add Operating Expense
          </button>
        </div>
      </div>

      {/* Low Stock Alerts when viewing Stock Purchases */}
      {activeTab === 'purchases' && lowStockItems.length > 0 && (
        <div className="glass-card p-5 rounded-[28px] border border-amber-500/30 bg-amber-500/[0.04] space-y-3">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-black uppercase tracking-widest">
            <AlertTriangle size={15} /> Low Stock Alerts ({lowStockItems.length} items)
          </div>
          <div className="flex flex-wrap gap-3">
            {lowStockItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 bg-black/50 border border-amber-500/20 rounded-2xl px-4 py-2 text-xs"
              >
                <span className="font-bold text-white">{item.name}</span>
                <span className="text-amber-300 font-semibold">
                  {Number(item.stock_quantity)} / min {Number(item.min_stock_level)} {item.unit}
                </span>
                <button
                  onClick={() => openRestockForItem(item)}
                  className="px-2.5 py-1 rounded-lg bg-gold-vibrant text-black text-[10px] font-black uppercase"
                >
                  Restock
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 rounded-[28px] border border-white/10">
          <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-2">
            Purchased Items Total
          </span>
          <p className="text-3xl font-serif font-black italic text-sky-400">
            {formatCurrency(activePurchaseTotal, 0)}
          </p>
        </div>
        <div className="glass-card p-6 rounded-[28px] border border-white/10">
          <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-2">
            Operating Expenses Total
          </span>
          <p className="text-3xl font-serif font-black italic text-amber-400">
            {formatCurrency(activeExpenseTotal, 0)}
          </p>
        </div>
        <div className="glass-card p-6 rounded-[28px] border border-white/10">
          <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-2">
            Combined Cost Outflow
          </span>
          <p className="text-3xl font-serif font-black italic text-gold-vibrant">
            {formatCurrency(activePurchaseTotal + activeExpenseTotal, 0)}
          </p>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="glass-card p-5 rounded-[28px] border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2 bg-black/50 p-1 rounded-2xl border border-white/10">
          <button
            onClick={() => setActiveTab('purchases')}
            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${
              activeTab === 'purchases' ? 'bg-gold-vibrant text-black' : 'text-white/40 hover:text-white'
            }`}
          >
            <ShoppingBag size={14} /> Purchased Items ({purchases.length})
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${
              activeTab === 'expenses' ? 'bg-gold-vibrant text-black' : 'text-white/40 hover:text-white'
            }`}
          >
            <Receipt size={14} /> Operating Expenses ({expenses.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-1 justify-end">
          <div className="relative min-w-[200px]">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, vendor, category..."
              className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-white outline-none focus:border-gold-vibrant/50"
            />
          </div>
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-gold-vibrant/50"
          />
          {monthFilter && (
            <button
              onClick={() => setMonthFilter('')}
              className="text-[10px] text-white/40 hover:text-white uppercase font-bold"
            >
              Clear
            </button>
          )}
          <button
            onClick={() => setShowArchived((v) => !v)}
            className={`px-4 py-2 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 ${
              showArchived
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-white/45 hover:text-white'
            }`}
          >
            <Archive size={13} /> {showArchived ? 'Archived On' : 'Show Archived'}
          </button>
        </div>
      </div>

      {/* Tables */}
      <div className="glass-card rounded-[36px] p-8 border border-white/10 overflow-x-auto">
        {loading ? (
          <p className="text-center py-16 text-xs uppercase tracking-[0.4em] text-white/30">Loading...</p>
        ) : activeTab === 'purchases' ? (
          purchases.length === 0 ? (
            <p className="text-center py-16 text-sm text-white/40">No purchased items logged for this filter.</p>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-widest">
                  <th className="pb-4">Date</th>
                  <th className="pb-4">Purchased Item</th>
                  <th className="pb-4">Category</th>
                  <th className="pb-4">Supplier</th>
                  <th className="pb-4 text-center">Qty</th>
                  <th className="pb-4 text-right">Unit Cost</th>
                  <th className="pb-4 text-right">Total</th>
                  <th className="pb-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {purchases.map((p) => (
                  <tr key={p.id} className={p.deleted_at ? 'opacity-50' : 'hover:bg-white/[0.02]'}>
                    <td className="py-4 text-white/60 whitespace-nowrap">{p.purchase_date}</td>
                    <td className="py-4">
                      <span className="font-bold text-white block">{p.item_name}</span>
                      {p.deleted_at && (
                        <span className="text-[9px] text-amber-400 uppercase font-bold">Archived</span>
                      )}
                    </td>
                    <td className="py-4 text-white/50">{p.category}</td>
                    <td className="py-4 text-white/50">{p.supplier_name || '—'}</td>
                    <td className="py-4 text-center text-white/80">
                      {Number(p.quantity)} {p.unit}
                    </td>
                    <td className="py-4 text-right text-white/60">{formatCurrency(p.unit_price, 0)}</td>
                    <td className="py-4 text-right font-black text-sky-400">{formatCurrency(p.total_amount, 0)}</td>
                    <td className="py-4 text-right">
                      <div className="inline-flex gap-2">
                        {!p.deleted_at ? (
                          <>
                            <button
                              onClick={() => openEditPurchase(p)}
                              className="p-2 rounded-lg bg-white/5 text-gold-vibrant hover:bg-gold-vibrant hover:text-black"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleSoftDeletePurchase(p)}
                              className="p-2 rounded-lg bg-white/5 text-red-400 hover:bg-red-500 hover:text-white"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleRestorePurchase(p)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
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
          )
        ) : expenses.length === 0 ? (
          <p className="text-center py-16 text-sm text-white/40">No operating expenses logged for this filter.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-widest">
                <th className="pb-4">Date</th>
                <th className="pb-4">Expense Title</th>
                <th className="pb-4">Category</th>
                <th className="pb-4">Vendor</th>
                <th className="pb-4">Method</th>
                <th className="pb-4 text-right">Amount</th>
                <th className="pb-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {expenses.map((ex) => (
                <tr key={ex.id} className={ex.deleted_at ? 'opacity-50' : 'hover:bg-white/[0.02]'}>
                  <td className="py-4 text-white/60 whitespace-nowrap">{ex.expense_date}</td>
                  <td className="py-4">
                    <span className="font-bold text-white block">{ex.title}</span>
                    {ex.deleted_at && (
                      <span className="text-[9px] text-amber-400 uppercase font-bold">Archived</span>
                    )}
                  </td>
                  <td className="py-4 text-white/50">{ex.category}</td>
                  <td className="py-4 text-white/50">{ex.vendor || '—'}</td>
                  <td className="py-4 uppercase text-[10px] text-white/50">{ex.payment_method}</td>
                  <td className="py-4 text-right font-black text-amber-400">{formatCurrency(ex.amount, 0)}</td>
                  <td className="py-4 text-right">
                    <div className="inline-flex gap-2">
                      {!ex.deleted_at ? (
                        <>
                          <button
                            onClick={() => openEditExpense(ex)}
                            className="p-2 rounded-lg bg-white/5 text-gold-vibrant hover:bg-gold-vibrant hover:text-black"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleSoftDeleteExpense(ex)}
                            className="p-2 rounded-lg bg-white/5 text-red-400 hover:bg-red-500 hover:text-white"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => handleRestoreExpense(ex)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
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
        )}
      </div>

      {/* Add/Edit Purchase Modal */}
      <AnimatePresence>
        {purchaseModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPurchaseModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-xl bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-serif font-black italic text-white uppercase">
                  {editingPurchase ? 'Edit Purchase' : 'Log New Purchased Item'}
                </h3>
                <button
                  onClick={() => setPurchaseModalOpen(false)}
                  className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSavePurchase} className="space-y-4">
                {!editingPurchase && (
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                      Link Existing Catalog Item (Optional)
                    </label>
                    <select
                      value={purchaseForm.product_id}
                      onChange={(e) => handleCatalogPick(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    >
                      <option value="" className="bg-black">-- Enter Brand-New Purchased Item --</option>
                      {catalogItems.map((i) => (
                        <option key={i.id} value={i.id} className="bg-black">
                          {i.name} ({i.item_type})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                      Item Name *
                    </label>
                    <input
                      type="text"
                      value={purchaseForm.item_name}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, item_name: e.target.value })}
                      placeholder="e.g. Fresh Milk / Boba Pearls"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                      Category
                    </label>
                    <select
                      value={purchaseForm.category}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, category: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    >
                      {PURCHASE_CATEGORIES.map((c) => (
                        <option key={c} value={c} className="bg-black">
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Quantity *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={purchaseForm.quantity}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Unit</label>
                    <input
                      type="text"
                      value={purchaseForm.unit}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, unit: e.target.value })}
                      placeholder="kg / L / pcs"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Unit Cost (Rs.) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={purchaseForm.unit_price}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, unit_price: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 flex justify-between items-center text-xs">
                  <span className="text-white/50 font-bold">Calculated Purchase Total</span>
                  <span className="text-gold-vibrant font-black text-base">
                    {formatCurrency((Number(purchaseForm.quantity) || 0) * (Number(purchaseForm.unit_price) || 0), 0)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Purchase Date *</label>
                    <input
                      type="date"
                      value={purchaseForm.purchase_date}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, purchase_date: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Supplier</label>
                    <input
                      type="text"
                      value={purchaseForm.supplier_name}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, supplier_name: e.target.value })}
                      placeholder="Supplier name"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Method</label>
                    <select
                      value={purchaseForm.payment_method}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, payment_method: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    >
                      <option value="cash" className="bg-black">Cash</option>
                      <option value="card" className="bg-black">Card</option>
                      <option value="bank_transfer" className="bg-black">Bank Transfer</option>
                      <option value="credit" className="bg-black">Credit</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Notes</label>
                  <input
                    type="text"
                    value={purchaseForm.notes}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })}
                    placeholder="Invoice # or remarks"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                  />
                </div>

                {!editingPurchase && !purchaseForm.product_id && (
                  <label className="flex items-center gap-2.5 text-xs text-white/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={purchaseForm.save_to_catalog}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, save_to_catalog: e.target.checked })}
                      className="w-4 h-4 accent-[#eec170]"
                    />
                    Also save as reusable Purchase Item in Items Master catalog
                  </label>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setPurchaseModalOpen(false)}
                    className="flex-1 py-3.5 rounded-2xl bg-white/5 text-white/60 text-[10px] font-black uppercase"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase"
                  >
                    {submitting ? 'Saving...' : 'Save Purchase'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add/Edit Expense Modal */}
      <AnimatePresence>
        {expenseModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setExpenseModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-serif font-black italic text-white uppercase">
                  {editingExpense ? 'Edit Expense' : 'Record Operating Expense'}
                </h3>
                <button
                  onClick={() => setExpenseModalOpen(false)}
                  className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveExpense} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Title *</label>
                  <input
                    type="text"
                    value={expenseForm.title}
                    onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                    placeholder="e.g. Monthly Electricity Bill"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Category</label>
                    <select
                      value={expenseForm.category}
                      onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c} className="bg-black">
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Amount (Rs.) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Date *</label>
                    <input
                      type="date"
                      value={expenseForm.expense_date}
                      onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Vendor</label>
                    <input
                      type="text"
                      value={expenseForm.vendor}
                      onChange={(e) => setExpenseForm({ ...expenseForm, vendor: e.target.value })}
                      placeholder="Payee"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Method</label>
                    <select
                      value={expenseForm.payment_method}
                      onChange={(e) => setExpenseForm({ ...expenseForm, payment_method: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    >
                      <option value="cash" className="bg-black">Cash</option>
                      <option value="card" className="bg-black">Card</option>
                      <option value="bank_transfer" className="bg-black">Bank Transfer</option>
                      <option value="online" className="bg-black">Online</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Notes</label>
                  <input
                    type="text"
                    value={expenseForm.notes}
                    onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })}
                    placeholder="Optional notes"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setExpenseModalOpen(false)}
                    className="flex-1 py-3.5 rounded-2xl bg-white/5 text-white/60 text-[10px] font-black uppercase"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase"
                  >
                    {submitting ? 'Saving...' : 'Save Expense'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PurchasesExpenses;
