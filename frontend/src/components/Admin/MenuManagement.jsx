import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  X,
  RefreshCw,
  Layers,
  DollarSign,
  RotateCcw,
  History,
  Search,
  Tag,
  Archive,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiRequest, formatCurrency } from '../../utils/api';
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
  image_url: '',
  is_available: true
};

const MenuManagement = () => {
  const { notify, confirmAction } = useUI();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Add / Edit Item Modal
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

  // Category CRUD Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState(null);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, cats] = await Promise.all([
        apiRequest(`/products?includeDeleted=${showArchived ? 'true' : 'false'}`),
        apiRequest(`/categories?includeDeleted=${showArchived ? 'true' : 'false'}`)
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (error) {
      notify.error(error.message || 'Failed to load items catalog.');
    } finally {
      setLoading(false);
    }
  }, [showArchived, notify]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const activeCategories = categories.filter((c) => !c.deleted_at);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      ...EMPTY_FORM,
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
      image_url: product.image_url || '',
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
    const minStockNum = Number(formData.min_stock_level || 0);
    if (!Number.isFinite(minStockNum) || minStockNum < 0) {
      errs.min_stock_level = 'Min stock level cannot be negative.';
    }
    if (formData.image_url && /^(javascript|data|vbscript):/i.test(formData.image_url.trim())) {
      errs.image_url = 'Unsupported URL protocol.';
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
        image_url: formData.image_url.trim() || null,
        is_available: Boolean(formData.is_available)
      };

      if (editingItem) {
        await apiRequest(`/products/${editingItem.id}`, { method: 'PUT', body: payload });
        notify.success(`"${payload.name}" updated successfully.`);
      } else {
        await apiRequest('/products', { method: 'POST', body: payload });
        notify.success(`"${payload.name}" added to catalog.`);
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
      title: 'Archive Item (Soft Delete)?',
      message: `"${product.name}" will be hidden from the active POS & menu, while all historical sales and monthly profit reports remain 100% intact. You can restore it anytime.`,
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
      notify.success(`"${product.name}" restored to active catalog.`);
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
      notify.error(error.message || 'Failed to update availability.');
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
      if (!Number.isFinite(newPrice) || newPrice < 0) {
        return notify.error('Selling price must be 0 or greater.');
      }
    } else if (!Number.isFinite(newPrice) || newPrice <= 0) {
      return notify.error('Selling price must be greater than 0.');
    }
    if (!Number.isFinite(newCost) || newCost < 0) {
      return notify.error('Cost price cannot be negative.');
    }

    setSubmitting(true);
    try {
      await apiRequest(`/products/${priceModalItem.id}/price`, {
        method: 'PATCH',
        body: {
          price: newPrice,
          cost_price: newCost,
          reason: priceForm.reason.trim() || 'Quick price update'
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
    if (catName.trim().length < 2) {
      return notify.error('Category name must be at least 2 characters.');
    }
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
      message: `Archive category "${cat.name}"? Existing items keep working and can be reassigned anytime.`,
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

  const filteredProducts = products.filter((p) => {
    if (typeFilter !== 'all' && p.item_type !== typeFilter) return false;
    if (categoryFilter !== 'all' && String(p.category_id || '') !== String(categoryFilter)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const match =
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category_name || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const typeBadge = (t) => {
    if (t === 'purchase') return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
    if (t === 'both') return 'bg-purple-500/10 text-purple-300 border-purple-500/20';
    return 'bg-gold-vibrant/10 text-gold-vibrant border-gold-vibrant/20';
  };

  return (
    <div className="flex flex-col gap-10 pb-28 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-end gap-6">
        <div>
          <div className="flex items-center gap-4 mb-3">
            <div className="w-12 h-12 bg-gold-vibrant/10 border border-gold-vibrant/30 rounded-2xl flex items-center justify-center text-gold-vibrant gold-glow">
              <Layers size={24} />
            </div>
            <div>
              <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.5em] block mb-1">
                Items & Menu Master
              </span>
              <h1 className="text-4xl md:text-5xl font-serif font-black italic tracking-tighter text-white uppercase leading-none">
                Items <span className="text-gold-vibrant not-italic">CRUD.</span>
              </h1>
            </div>
          </div>
          <p className="text-white/40 text-xs uppercase tracking-[0.25em] font-semibold">
            Manage sale items, purchased stock, prices, details & soft-archived records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setCatModalOpen(true)}
            className="px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all"
          >
            <Tag size={14} /> Categories
          </button>
          <button
            onClick={openCreateModal}
            className="bg-gold-vibrant text-black px-7 py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] hover:brightness-110 transition-all shadow-[0_15px_40px_rgba(238,193,112,0.3)] flex items-center gap-2.5 gold-glow"
          >
            <Plus size={16} strokeWidth={3} /> Add New Item
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="glass-card p-5 rounded-[28px] border border-white/10 flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items by name, SKU or category..."
            className="w-full bg-black/50 border border-white/10 rounded-xl pl-11 pr-4 py-2.5 text-xs text-white placeholder:text-white/25 focus:border-gold-vibrant/50 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
          {[
            { id: 'all', label: 'All Types' },
            { id: 'sale', label: 'Sale' },
            { id: 'purchase', label: 'Purchased' },
            { id: 'both', label: 'Both' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTypeFilter(t.id)}
              className={`px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                typeFilter === t.id ? 'bg-gold-vibrant text-black' : 'text-white/40 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-gold-vibrant/50"
        >
          <option value="all" className="bg-black">All Categories</option>
          {activeCategories.map((c) => (
            <option key={c.id} value={c.id} className="bg-black">
              {c.name}
            </option>
          ))}
        </select>

        <button
          onClick={() => setShowArchived((v) => !v)}
          className={`px-4 py-2.5 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-2 transition-all ${
            showArchived
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
          }`}
        >
          <Archive size={14} /> {showArchived ? 'Showing Archived' : 'Show Archived'}
        </button>
      </div>

      {/* Items Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-32 gap-6">
          <RefreshCw className="animate-spin text-gold-vibrant opacity-40" size={48} />
          <p className="text-white/25 font-black tracking-[0.6em] text-[10px] uppercase">Loading Items...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="glass-card rounded-[36px] p-16 text-center border border-white/10">
          <p className="text-white/40 text-sm font-semibold mb-4">No matching items found.</p>
          <button
            onClick={openCreateModal}
            className="px-6 py-3 bg-gold-vibrant text-black rounded-xl text-[10px] font-black uppercase tracking-widest"
          >
            Create First Item
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const isArchived = Boolean(product.deleted_at);
            const margin =
              Number(product.price) > 0 && Number(product.cost_price) > 0
                ? Number(product.price) - Number(product.cost_price)
                : null;
            const lowStock =
              Number(product.min_stock_level) > 0 &&
              Number(product.stock_quantity) <= Number(product.min_stock_level);

            return (
              <div
                key={product.id}
                className={`glass-card rounded-[32px] p-7 border transition-all flex flex-col justify-between ${
                  isArchived
                    ? 'border-amber-500/20 bg-amber-500/[0.02] opacity-75'
                    : 'border-white/10 hover:border-gold-vibrant/30'
                }`}
              >
                <div>
                  {/* Top Badges & Actions */}
                  <div className="flex justify-between items-start gap-3 mb-5">
                    <div className="flex flex-wrap gap-2">
                      <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${typeBadge(product.item_type)}`}>
                        {product.item_type || 'sale'}
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/60">
                        {product.category_name || 'Uncategorized'}
                      </span>
                      {isArchived && (
                        <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300">
                          Archived
                        </span>
                      )}
                      {!isArchived && !product.is_available && (
                        <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400">
                          Unavailable
                        </span>
                      )}
                    </div>

                    <div className="flex gap-1.5 shrink-0">
                      {!isArchived ? (
                        <>
                          <button
                            onClick={() => handleToggleAvailability(product)}
                            title={product.is_available ? 'Mark Unavailable' : 'Mark Available'}
                            className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-gold-vibrant hover:border-gold-vibrant/30 transition-all"
                          >
                            {product.is_available ? <Eye size={15} /> : <EyeOff size={15} />}
                          </button>
                          <button
                            onClick={() => openEditModal(product)}
                            title="Edit Item Details"
                            className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gold-vibrant hover:bg-gold-vibrant hover:text-black transition-all"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleSoftDelete(product)}
                            title="Soft Delete / Archive"
                            className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-red-400/70 hover:bg-red-500 hover:text-white transition-all"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => handleRestore(product)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500 hover:text-black text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
                        >
                          <RotateCcw size={13} /> Restore
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-2xl font-serif font-black italic text-white tracking-tight mb-1.5">
                    {product.name}
                  </h3>
                  <p className="text-xs text-white/45 line-clamp-2 min-h-[34px] mb-5">
                    {product.description || 'No description added.'}
                  </p>

                  {/* Pricing & Stock Grid */}
                  <div className="grid grid-cols-3 gap-3 bg-black/40 p-4 rounded-2xl border border-white/5 mb-5">
                    <div>
                      <span className="text-[8px] font-black uppercase tracking-widest text-white/35 block mb-1">
                        Selling Price
                      </span>
                      <span className="text-base font-black text-gold-vibrant">
                        {formatCurrency(product.price, 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[8px] font-black uppercase tracking-widest text-white/35 block mb-1">
                        Cost Price
                      </span>
                      <span className="text-sm font-bold text-white/80">
                        {formatCurrency(product.cost_price, 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[8px] font-black uppercase tracking-widest text-white/35 block mb-1">
                        Stock
                      </span>
                      <span className={`text-sm font-bold ${lowStock ? 'text-amber-400' : 'text-white/80'}`}>
                        {Number(product.stock_quantity || 0)} {product.unit || 'pcs'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-white/5 gap-3">
                  <div className="text-[10px] text-white/35 font-semibold">
                    {margin !== null ? (
                      <span>Margin: <strong className="text-emerald-400">{formatCurrency(margin, 0)}</strong></span>
                    ) : (
                      <span>UID #{String(product.id).padStart(4, '0')}</span>
                    )}
                  </div>

                  {!isArchived && (
                    <button
                      onClick={() => openPriceModal(product)}
                      className="px-4 py-2 rounded-xl bg-gold-vibrant/10 border border-gold-vibrant/25 text-gold-vibrant hover:bg-gold-vibrant hover:text-black text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
                    >
                      <DollarSign size={13} /> Change Price
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Item Modal */}
      <AnimatePresence>
        {formModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFormModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <span className="text-[9px] font-black uppercase tracking-[0.4em] text-gold-vibrant block mb-1">
                    {editingItem ? 'Update Item Details' : 'Create Item'}
                  </span>
                  <h2 className="text-2xl font-serif font-black italic text-white uppercase">
                    {editingItem ? editingItem.name : 'New Catalog Item'}
                  </h2>
                </div>
                <button
                  onClick={() => setFormModalOpen(false)}
                  className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveItem} noValidate className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Item Name *
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Belgian Choco Shake"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    />
                    {formErrors.name && <p className="text-[10px] text-red-400">{formErrors.name}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Item Type *
                    </label>
                    <select
                      value={formData.item_type}
                      onChange={(e) => setFormData({ ...formData, item_type: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    >
                      <option value="sale" className="bg-black">Sale Item (Menu / POS)</option>
                      <option value="purchase" className="bg-black">Purchased Item (Stock / Ingredient)</option>
                      <option value="both" className="bg-black">Both (Purchased & Sold)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Selling Price (Rs.) {formData.item_type !== 'purchase' ? '*' : ''}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    />
                    {formErrors.price && <p className="text-[10px] text-red-400">{formErrors.price}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Cost Price (Rs.)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.cost_price}
                      onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    />
                    {formErrors.cost_price && <p className="text-[10px] text-red-400">{formErrors.cost_price}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Stock Qty
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.stock_quantity}
                      onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    />
                    {formErrors.stock_quantity && <p className="text-[10px] text-red-400">{formErrors.stock_quantity}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Unit
                    </label>
                    <input
                      type="text"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                      placeholder="cup / pcs / kg"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Category
                    </label>
                    <select
                      value={formData.category_id}
                      onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    >
                      <option value="" className="bg-black">Uncategorized</option>
                      {activeCategories.map((c) => (
                        <option key={c.id} value={c.id} className="bg-black">
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      SKU / Code
                    </label>
                    <input
                      type="text"
                      value={formData.sku}
                      onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                      placeholder="Optional SKU"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      Min Stock Alert
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.min_stock_level}
                      onChange={(e) => setFormData({ ...formData, min_stock_level: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                    Image URL
                  </label>
                  <input
                    type="text"
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50"
                  />
                  {formErrors.image_url && <p className="text-[10px] text-red-400">{formErrors.image_url}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    placeholder="Describe ingredients or details..."
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant/50 resize-none"
                  />
                </div>

                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formData.is_available}
                    onChange={(e) => setFormData({ ...formData, is_available: e.target.checked })}
                    className="w-4 h-4 accent-[#eec170]"
                  />
                  <span className="text-xs font-semibold text-white/75">
                    Available for active use in POS & Menu
                  </span>
                </label>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setFormModalOpen(false)}
                    className="flex-1 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white/60 text-[10px] font-black uppercase tracking-widest"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest hover:brightness-110 disabled:opacity-50"
                  >
                    {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Item'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Change Price & Audit History Modal */}
      <AnimatePresence>
        {priceModalItem && (
          <div className="fixed inset-0 z-[210] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPriceModalItem(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <span className="text-[9px] font-black uppercase tracking-[0.4em] text-gold-vibrant block mb-1">
                    Price Control & Audit
                  </span>
                  <h3 className="text-2xl font-serif font-black italic text-white">
                    {priceModalItem.name}
                  </h3>
                </div>
                <button
                  onClick={() => setPriceModalItem(null)}
                  className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSavePrice} className="space-y-4 mb-8">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      New Selling Price (Rs.)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={priceForm.price}
                      onChange={(e) => setPriceForm({ ...priceForm, price: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-gold-vibrant outline-none focus:border-gold-vibrant"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                      New Cost Price (Rs.)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={priceForm.cost_price}
                      onChange={(e) => setPriceForm({ ...priceForm, cost_price: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:border-gold-vibrant"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                    Reason for Change
                  </label>
                  <input
                    type="text"
                    value={priceForm.reason}
                    onChange={(e) => setPriceForm({ ...priceForm, reason: e.target.value })}
                    placeholder="e.g. Ingredient cost increase / Seasonal promo"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-2xl bg-gold-vibrant text-black font-black text-[10px] uppercase tracking-[0.3em] hover:brightness-110 disabled:opacity-50"
                >
                  {submitting ? 'Updating...' : 'Apply Price Update'}
                </button>
              </form>

              <div className="border-t border-white/10 pt-5">
                <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 flex items-center gap-2 mb-3">
                  <History size={13} /> Price Change History
                </h4>
                {priceHistoryLoading ? (
                  <p className="text-xs text-white/30">Loading history...</p>
                ) : priceHistory.length === 0 ? (
                  <p className="text-xs text-white/30">No recorded price changes yet.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {priceHistory.map((h) => (
                      <div key={h.id} className="bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs flex justify-between items-center">
                        <div>
                          <p className="text-white/80 font-semibold">
                            Sell: {formatCurrency(h.old_price, 0)} → <span className="text-gold-vibrant">{formatCurrency(h.new_price, 0)}</span>
                          </p>
                          <p className="text-[10px] text-white/35">
                            {h.reason || 'Updated'} • {h.changed_by_name}
                          </p>
                        </div>
                        <span className="text-[10px] text-white/30">
                          {new Date(h.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Categories Manager Modal */}
      <AnimatePresence>
        {catModalOpen && (
          <div className="fixed inset-0 z-[210] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCatModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 max-h-[88vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-serif font-black italic text-white uppercase">Categories</h3>
                <button
                  onClick={() => setCatModalOpen(false)}
                  className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveCategory} className="space-y-3 mb-6">
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category name..."
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-gold-vibrant"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest"
                  >
                    {editingCatId ? 'Update Category' : 'Add Category'}
                  </button>
                  {editingCatId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(null);
                        setCatName('');
                        setCatDesc('');
                      }}
                      className="px-4 py-3 rounded-xl bg-white/5 text-white/50 text-[10px] font-black uppercase"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="space-y-2.5">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-white flex items-center gap-2">
                        {cat.name}
                        {cat.deleted_at && (
                          <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 uppercase">
                            Archived
                          </span>
                        )}
                      </p>
                      {cat.description && <p className="text-[11px] text-white/35">{cat.description}</p>}
                    </div>
                    <div className="flex gap-2">
                      {!cat.deleted_at ? (
                        <>
                          <button
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setCatName(cat.name);
                              setCatDesc(cat.description || '');
                            }}
                            className="p-2 rounded-lg bg-white/5 text-gold-vibrant hover:bg-gold-vibrant hover:text-black"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleSoftDeleteCategory(cat)}
                            className="p-2 rounded-lg bg-white/5 text-red-400 hover:bg-red-500 hover:text-white"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => handleRestoreCategory(cat)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                        >
                          <RotateCcw size={12} /> Restore
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MenuManagement;
