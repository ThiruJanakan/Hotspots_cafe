import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  X,
  RefreshCw,
  DollarSign,
  RotateCcw,
  History,
  Search,
  Tag,
  Eye,
  EyeOff,
  Download
} from 'lucide-react';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { loadPdfTools } from '../../utils/pdfExport';
import { useUI } from '../Common/UIContext';

const EMPTY_FORM = {
  name: '',
  item_type: 'sale',
  price: '',
  cost_price: '0',
  unit: 'cup',
  stock_quantity: '0',
  min_stock_level: '0',
  sku: '',
  description: '',
  category_id: '',
  is_available: true
};

const MenuManagement = () => {
  const { notify, confirmAction } = useUI();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeSubTab, setActiveSubTab] = useState('all'); // all | sale | purchase | both | archived | categories
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Create / Edit Item Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Quick Change Price Modal + History
  const [priceModalItem, setPriceModalItem] = useState(null);
  const [priceForm, setPriceForm] = useState({ price: '', cost_price: '', reason: '' });
  const [priceHistory, setPriceHistory] = useState([]);
  const [priceHistoryLoading, setPriceHistoryLoading] = useState(false);

  // Category Form inside Categories tab
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState(null);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, cats] = await Promise.all([
        apiRequest('/products?includeDeleted=true'),
        apiRequest('/categories?includeDeleted=true')
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (error) {
      notify.error(error.message || 'Failed to load item master.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const activeCategories = categories.filter((c) => !c.deleted_at);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      ...EMPTY_FORM,
      item_type: activeSubTab === 'purchase' ? 'purchase' : 'sale',
      category_id: activeCategories[0]?.id ? String(activeCategories[0].id) : ''
    });
    setFormErrors({});
    setFormModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingItem(product);
    setFormData({
      name: product.name || '',
      item_type: product.item_type || 'sale',
      price: product.price !== undefined ? String(product.price) : '',
      cost_price: product.cost_price !== undefined ? String(product.cost_price) : '0',
      unit: product.unit || 'cup',
      stock_quantity: product.stock_quantity !== undefined ? String(product.stock_quantity) : '0',
      min_stock_level: product.min_stock_level !== undefined ? String(product.min_stock_level) : '0',
      sku: product.sku || '',
      description: product.description || '',
      category_id: product.category_id ? String(product.category_id) : '',
      is_available: Boolean(product.is_available)
    });
    setFormErrors({});
    setFormModalOpen(true);
  };

  const validateItemForm = () => {
    const errs = {};
    const trimmedName = formData.name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      errs.name = 'Item name must be at least 2 characters.';
    }
    const priceNum = Number(formData.price);
    if (formData.item_type === 'purchase') {
      if (formData.price !== '' && (!Number.isFinite(priceNum) || priceNum < 0)) {
        errs.price = 'Selling price must be 0 or greater.';
      }
    } else if (formData.price === '' || !Number.isFinite(priceNum) || priceNum <= 0) {
      errs.price = 'Selling price must be greater than 0.';
    }
    const costNum = Number(formData.cost_price || 0);
    if (!Number.isFinite(costNum) || costNum < 0) {
      errs.cost_price = 'Cost price cannot be negative.';
    }
    const stockNum = Number(formData.stock_quantity || 0);
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      errs.stock_quantity = 'Stock quantity cannot be negative.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!validateItemForm()) return;

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        item_type: formData.item_type,
        price: formData.price === '' ? 0 : Number(formData.price),
        cost_price: Number(formData.cost_price || 0),
        unit: formData.unit.trim() || 'pcs',
        stock_quantity: Number(formData.stock_quantity || 0),
        min_stock_level: Number(formData.min_stock_level || 0),
        sku: formData.sku.trim() || null,
        description: formData.description.trim() || null,
        category_id: formData.category_id ? Number(formData.category_id) : null,
        is_available: Boolean(formData.is_available)
      };

      if (editingItem) {
        await apiRequest(`/products/${editingItem.id}`, { method: 'PUT', body: payload });
        notify.success(`"${payload.name}" updated.`);
      } else {
        await apiRequest('/products', { method: 'POST', body: payload });
        notify.success(`"${payload.name}" added to Item Master.`);
      }
      setFormModalOpen(false);
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to save item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSoftDelete = async (product) => {
    const confirmed = await confirmAction({
      title: 'Archive Item?',
      message: `"${product.name}" will be moved to Archived Items while preserving all historical sales and monthly profit reports. You can restore it anytime.`,
      confirmLabel: 'Archive Item',
      variant: 'danger'
    });
    if (!confirmed) return;

    try {
      await apiRequest(`/products/${product.id}`, { method: 'DELETE' });
      notify.success(`"${product.name}" archived safely.`);
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to archive item.');
    }
  };

  const handleRestore = async (product) => {
    try {
      await apiRequest(`/products/${product.id}/restore`, { method: 'PATCH' });
      notify.success(`"${product.name}" restored.`);
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to restore item.');
    }
  };

  const handleToggleAvailability = async (product) => {
    try {
      await apiRequest(`/products/${product.id}/availability`, {
        method: 'PATCH',
        body: { is_available: !product.is_available }
      });
      notify.info(`"${product.name}" marked ${!product.is_available ? 'available' : 'unavailable'}.`);
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to toggle availability.');
    }
  };

  const openPriceModal = async (product) => {
    setPriceModalItem(product);
    setPriceForm({
      price: String(product.price ?? 0),
      cost_price: String(product.cost_price ?? 0),
      reason: ''
    });
    setPriceHistoryLoading(true);
    try {
      const history = await apiRequest(`/products/${product.id}/price-history`);
      setPriceHistory(Array.isArray(history) ? history : []);
    } catch {
      setPriceHistory([]);
    } finally {
      setPriceHistoryLoading(false);
    }
  };

  const handleSavePrice = async (e) => {
    e.preventDefault();
    if (!priceModalItem) return;

    const newPrice = Number(priceForm.price);
    const newCost = Number(priceForm.cost_price);
    if (priceModalItem.item_type === 'purchase') {
      if (!Number.isFinite(newPrice) || newPrice < 0) return notify.error('Selling price must be 0 or greater.');
    } else if (!Number.isFinite(newPrice) || newPrice <= 0) {
      return notify.error('Selling price must be greater than 0.');
    }
    if (!Number.isFinite(newCost) || newCost < 0) return notify.error('Cost price cannot be negative.');

    setSubmitting(true);
    try {
      await apiRequest(`/products/${priceModalItem.id}/price`, {
        method: 'PATCH',
        body: {
          price: newPrice,
          cost_price: newCost,
          reason: priceForm.reason.trim() || 'Manual price adjustment'
        }
      });
      notify.success(`Updated price for "${priceModalItem.name}".`);
      setPriceModalItem(null);
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to update price.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (catName.trim().length < 2) return notify.error('Category name must be at least 2 characters.');
    try {
      if (editingCatId) {
        await apiRequest(`/categories/${editingCatId}`, {
          method: 'PUT',
          body: { name: catName.trim(), description: catDesc.trim() || null }
        });
        notify.success('Category updated.');
      } else {
        await apiRequest('/categories', {
          method: 'POST',
          body: { name: catName.trim(), description: catDesc.trim() || null }
        });
        notify.success('Category created.');
      }
      setCatName('');
      setCatDesc('');
      setEditingCatId(null);
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to save category.');
    }
  };

  const handleSoftDeleteCategory = async (cat) => {
    const ok = await confirmAction({
      title: 'Archive Category?',
      message: `Archive category "${cat.name}"?`,
      confirmLabel: 'Archive',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/categories/${cat.id}`, { method: 'DELETE' });
      notify.success('Category archived.');
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to archive category.');
    }
  };

  const handleRestoreCategory = async (cat) => {
    try {
      await apiRequest(`/categories/${cat.id}/restore`, { method: 'PATCH' });
      notify.success('Category restored.');
      fetchCatalog();
    } catch (error) {
      notify.error(error.message || 'Failed to restore category.');
    }
  };

  const exportCatalogPDF = async () => {
    const activeItems = products.filter((p) => !p.deleted_at);
    const { jsPDF, autoTable } = await loadPdfTools();
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('MR. SHAKERS — ITEM MASTER CATALOG', 14, 20);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);
    autoTable(doc, {
      startY: 34,
      head: [['Name', 'Type', 'Category', 'Sell Price', 'Cost Price', 'Stock', 'Status']],
      body: activeItems.map((i) => [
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
    doc.save(`mr-shakers-item-master-${getTodayDateStr()}.pdf`);
  };

  const filteredProducts = products.filter((p) => {
    const isArchived = Boolean(p.deleted_at);
    if (activeSubTab === 'archived') {
      if (!isArchived) return false;
    } else {
      if (isArchived) return false;
      if (activeSubTab === 'sale' && p.item_type !== 'sale') return false;
      if (activeSubTab === 'purchase' && p.item_type !== 'purchase') return false;
      if (activeSubTab === 'both' && p.item_type !== 'both') return false;
    }

    if (categoryFilter !== 'all' && String(p.category_id || '') !== String(categoryFilter)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category_name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const archivedCount = products.filter((p) => Boolean(p.deleted_at)).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Item Master &amp; Price Control</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, edit, update prices, manage categories, and soft-archive/restore items
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={exportCatalogPDF}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download size={14} /> Export Catalog PDF
          </button>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5"
          >
            <Plus size={15} /> Add New Item
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1">
        {[
          { id: 'all', label: `All Active (${products.filter((p) => !p.deleted_at).length})` },
          { id: 'sale', label: 'Sale Items' },
          { id: 'purchase', label: 'Purchased / Stock' },
          { id: 'both', label: 'Both' },
          { id: 'categories', label: `Categories (${activeCategories.length})` },
          { id: 'archived', label: `Archived (${archivedCount})` }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeSubTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeSubTab === 'categories' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 h-fit">
            <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Tag size={15} className="text-amber-600" />
              {editingCatId ? 'Edit Category' : 'Add Category'}
            </h2>
            <form onSubmit={handleSaveCategory} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Classic"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Optional description"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  {editingCatId ? 'Save Category' : 'Create Category'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName('');
                      setCatDesc('');
                    }}
                    className="px-3 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className={cat.deleted_at ? 'opacity-60' : 'hover:bg-slate-50'}>
                    <td className="py-3 pr-4 font-semibold text-slate-900">{cat.name}</td>
                    <td className="py-3 pr-4 text-slate-500">{cat.description || '—'}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          cat.deleted_at ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {cat.deleted_at ? 'Archived' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {!cat.deleted_at ? (
                          <>
                            <button
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setCatName(cat.name);
                                setCatDesc(cat.description || '');
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleSoftDeleteCategory(cat)}
                              className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleRestoreCategory(cat)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-1"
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
        </div>
      ) : (
        <>
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items by name, SKU, or category..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-900 outline-none focus:border-amber-500"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none"
            >
              <option value="all">All Categories</option>
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              onClick={fetchCatalog}
              className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={14} />
            </button>
          </div>

          {/* Items Data Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            {loading ? (
              <p className="py-12 text-center text-xs text-slate-400">Loading items...</p>
            ) : filteredProducts.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">No items match the selected filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-3 px-4 font-semibold">Item Name</th>
                      <th className="py-3 px-3 font-semibold">Type</th>
                      <th className="py-3 px-3 font-semibold">Category</th>
                      <th className="py-3 px-3 font-semibold text-right">Selling Price</th>
                      <th className="py-3 px-3 font-semibold text-right">Cost Price</th>
                      <th className="py-3 px-3 font-semibold text-center">Stock</th>
                      <th className="py-3 px-3 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((product) => {
                      const isArchived = Boolean(product.deleted_at);
                      const lowStock =
                        Number(product.min_stock_level) > 0 &&
                        Number(product.stock_quantity) <= Number(product.min_stock_level);
                      return (
                        <tr key={product.id} className={isArchived ? 'bg-amber-50/40 opacity-75' : 'hover:bg-slate-50'}>
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">{product.name}</p>
                            <p className="text-[11px] text-slate-500 line-clamp-1">
                              {product.sku ? `SKU: ${product.sku} • ` : ''}
                              {product.description || 'No description'}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                product.item_type === 'purchase'
                                  ? 'bg-sky-100 text-sky-800'
                                  : product.item_type === 'both'
                                    ? 'bg-purple-100 text-purple-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {product.item_type}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{product.category_name || 'Uncategorized'}</td>
                          <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                            {formatCurrency(product.price, 0)}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-600 tabular-nums">
                            {formatCurrency(product.cost_price, 0)}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`font-semibold tabular-nums ${lowStock ? 'text-amber-700' : 'text-slate-700'}`}>
                              {Number(product.stock_quantity || 0)} {product.unit || 'pcs'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            {isArchived ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase">
                                Archived
                              </span>
                            ) : (
                              <button
                                onClick={() => handleToggleAvailability(product)}
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                  product.is_available
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                }`}
                              >
                                {product.is_available ? <Eye size={11} /> : <EyeOff size={11} />}
                                {product.is_available ? 'Active' : 'Hidden'}
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {!isArchived ? (
                                <>
                                  <button
                                    onClick={() => openPriceModal(product)}
                                    title="Change Price & View History"
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-[11px] font-semibold inline-flex items-center gap-1"
                                  >
                                    <DollarSign size={12} /> Price
                                  </button>
                                  <button
                                    onClick={() => openEditModal(product)}
                                    title="Edit Item Details"
                                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleSoftDelete(product)}
                                    title="Archive (Soft Delete)"
                                    className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => handleRestore(product)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-200 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <RotateCcw size={12} /> Restore
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Create / Edit Item Modal */}
      {formModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div onClick={() => setFormModalOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingItem ? `Edit Item: ${editingItem.name}` : 'Create New Item'}
              </h2>
              <button onClick={() => setFormModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveItem} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                  />
                  {formErrors.name && <p className="text-xs text-red-600 mt-1">{formErrors.name}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Type *</label>
                  <select
                    value={formData.item_type}
                    onChange={(e) => setFormData({ ...formData, item_type: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                  >
                    <option value="sale">Sale Item (Menu / POS)</option>
                    <option value="purchase">Purchased Item (Stock / Ingredient)</option>
                    <option value="both">Both (Purchased &amp; Sold)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling Price (Rs.) {formData.item_type !== 'purchase' ? '*' : ''}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                  {formErrors.price && <p className="text-xs text-red-600 mt-1">{formErrors.price}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Price (Rs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.cost_price}
                    onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                  {formErrors.cost_price && <p className="text-xs text-red-600 mt-1">{formErrors.cost_price}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.stock_quantity}
                    onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    placeholder="cup / pcs / kg"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={formData.category_id}
                    onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  >
                    <option value="">Uncategorized</option>
                    {activeCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU / Code</label>
                  <input
                    type="text"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    placeholder="Optional"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Min Stock Alert</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.min_stock_level}
                    onChange={(e) => setFormData({ ...formData, min_stock_level: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-sm outline-none resize-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_available}
                  onChange={(e) => setFormData({ ...formData, is_available: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
                Available for active use in POS
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Change Price & Audit History Modal */}
      {priceModalItem && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4">
          <div onClick={() => setPriceModalItem(null)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-200">
              <div>
                <span className="text-xs font-semibold text-amber-700">Price Update &amp; Audit</span>
                <h3 className="text-lg font-bold text-slate-900">{priceModalItem.name}</h3>
              </div>
              <button onClick={() => setPriceModalItem(null)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="space-y-4 mb-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (Rs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={priceForm.price}
                    onChange={(e) => setPriceForm({ ...priceForm, price: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Price (Rs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={priceForm.cost_price}
                    onChange={(e) => setPriceForm({ ...priceForm, cost_price: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Change</label>
                <input
                  type="text"
                  value={priceForm.reason}
                  onChange={(e) => setPriceForm({ ...priceForm, reason: e.target.value })}
                  placeholder="e.g. Ingredient cost increase"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs uppercase tracking-wider disabled:opacity-50"
              >
                {submitting ? 'Updating...' : 'Apply Price Update'}
              </button>
            </form>

            <div className="border-t border-slate-200 pt-4">
              <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2.5">
                <History size={13} /> Price History
              </h4>
              {priceHistoryLoading ? (
                <p className="text-xs text-slate-400">Loading history...</p>
              ) : priceHistory.length === 0 ? (
                <p className="text-xs text-slate-400">No recorded price changes yet.</p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {priceHistory.map((h) => (
                    <div
                      key={h.id}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs flex justify-between items-center"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {formatCurrency(h.old_price, 0)} →{' '}
                          <span className="text-amber-700">{formatCurrency(h.new_price, 0)}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {h.reason || 'Updated'} • {h.changed_by_name}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(h.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MenuManagement;
