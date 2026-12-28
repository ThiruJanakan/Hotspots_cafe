import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Check,
  Search,
  Edit3,
  Calendar,
  Loader2,
  CreditCard,
  Banknote,
  Smartphone
} from 'lucide-react';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const POSTerminal = () => {
  const { notify } = useUI();
  const [products, setProducts] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [cart, setCart] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [receiptSnapshot, setReceiptSnapshot] = useState(null);
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [orderDate, setOrderDate] = useState(getTodayDateStr());
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [discountApplied, setDiscountApplied] = useState(false);

  // Quick Add New Sale Item Modal inside POS
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickItem, setQuickItem] = useState({ name: '', price: '', category_id: '', unit: 'cup' });
  const [quickSaving, setQuickSaving] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const [prodData, catData] = await Promise.all([
        apiRequest('/products?type=sellable&availableOnly=true'),
        apiRequest('/categories')
      ]);
      setProducts(Array.isArray(prodData) ? prodData : []);
      setCategoriesList(Array.isArray(catData) ? catData : []);
      if (Array.isArray(catData) && catData.length > 0) {
        setQuickItem((prev) => (prev.category_id ? prev : { ...prev, category_id: String(catData[0].id) }));
      }
    } catch (error) {
      notify.error(error.message || 'Failed to load sellable items.');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const categories = ['All', ...new Set(products.map((p) => p.category_name || 'Uncategorized'))];

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: Number(product.price),
          defaultPrice: Number(product.price),
          quantity: 1,
          editingPrice: false
        }
      ];
    });
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const updateQuantity = (id, delta) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newQty = Math.max(1, Math.min(1000, item.quantity + delta));
          return { ...item, quantity: newQty };
        }
        return item;
      })
    );
  };

  const updateCartItemPrice = (id, rawVal) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, price: rawVal };
        }
        return item;
      })
    );
  };

  const toggleEditItemPrice = (id) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const parsed = Number(item.price);
          const safePrice = Number.isFinite(parsed) && parsed > 0 ? parsed : item.defaultPrice;
          return { ...item, price: safePrice, editingPrice: !item.editingPrice };
        }
        return item;
      })
    );
  };

  const subtotal = cart.reduce((sum, item) => {
    const p = Number(item.price);
    return sum + (Number.isFinite(p) && p > 0 ? p : 0) * item.quantity;
  }, 0);
  const discountAmount = discountApplied ? Math.round(subtotal * 0.05) : 0;
  const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const receivedNum = amountReceived === '' ? 0 : Number(amountReceived);

  const handleCheckout = async () => {
    if (cart.length === 0 || isSubmitting) return;

    for (const item of cart) {
      const p = Number(item.price);
      if (!Number.isFinite(p) || p <= 0) {
        return notify.error(`Please enter a valid positive price for "${item.name}".`);
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return notify.error(`Invalid quantity for "${item.name}".`);
      }
    }

    if (!orderDate) {
      return notify.error('Please select a valid sale date.');
    }

    if (amountReceived !== '' && (!Number.isFinite(receivedNum) || receivedNum < total)) {
      return notify.error(`Amount received (${formatCurrency(receivedNum)}) cannot be less than total (${formatCurrency(total)}).`);
    }

    setIsSubmitting(true);
    try {
      const data = await apiRequest('/orders', {
        method: 'POST',
        body: {
          items: cart.map((item) => ({
            product_id: item.id,
            quantity: item.quantity,
            unit_price: Number(item.price)
          })),
          discount_amount: discountAmount,
          payment_method: paymentMethod,
          order_date: orderDate,
          notes: notes.trim() || null
        }
      });

      setReceiptSnapshot({
        orderId: data.orderId,
        items: cart.map((i) => ({ ...i, price: Number(i.price) })),
        subtotal,
        discountAmount,
        total: Number(data.order?.total_price ?? total),
        paymentMethod,
        orderDate,
        amountReceived: receivedNum
      });
      setIsCheckingOut(true);
      notify.success(`Order #ORD-${String(data.orderId).padStart(3, '0')} recorded!`);
    } catch (error) {
      notify.error(error.message || 'Failed to save order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickAddItem = async (e) => {
    e.preventDefault();
    const name = quickItem.name.trim();
    const price = Number(quickItem.price);
    if (name.length < 2) return notify.error('Item name must be at least 2 characters.');
    if (!Number.isFinite(price) || price <= 0) return notify.error('Price must be greater than 0.');

    setQuickSaving(true);
    try {
      const res = await apiRequest('/products', {
        method: 'POST',
        body: {
          name,
          item_type: 'sale',
          price,
          unit: quickItem.unit.trim() || 'cup',
          category_id: quickItem.category_id ? Number(quickItem.category_id) : null,
          is_available: true
        }
      });
      notify.success(`"${name}" added to menu and ready to sell!`);
      setQuickAddOpen(false);
      setQuickItem({
        name: '',
        price: '',
        category_id: categoriesList[0]?.id ? String(categoriesList[0].id) : '',
        unit: 'cup'
      });
      await fetchProducts();
      if (res.product) addToCart(res.product);
    } catch (error) {
      notify.error(error.message || 'Failed to add sale item.');
    } finally {
      setQuickSaving(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    const catMatch = activeCategory === 'All' || (p.category_name || 'Uncategorized') === activeCategory;
    const searchMatch =
      !search.trim() ||
      (p.name || '').toLowerCase().includes(search.trim().toLowerCase()) ||
      (p.category_name || '').toLowerCase().includes(search.trim().toLowerCase());
    return catMatch && searchMatch;
  });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 h-full relative">
      {/* Products Grid */}
      <div className="xl:col-span-8 flex flex-col gap-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sales items..."
              className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-xs text-white placeholder:text-white/25 focus:border-gold-vibrant/50 outline-none"
            />
          </div>
          <button
            onClick={() => setQuickAddOpen(true)}
            className="px-5 py-3 rounded-2xl bg-gold-vibrant/15 border border-gold-vibrant/30 text-gold-vibrant hover:bg-gold-vibrant hover:text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all"
          >
            <Plus size={14} /> Add Sale Item
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide shrink-0">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-6 py-3 rounded-2xl font-black transition-all text-[10px] tracking-[0.25em] uppercase border shrink-0 ${
                activeCategory === cat
                  ? 'bg-gold-vibrant text-black border-gold-vibrant shadow-[0_10px_25px_rgba(238,193,112,0.25)]'
                  : 'bg-white/[0.03] text-white/40 border-white/10 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-gold-vibrant/50 text-xs uppercase tracking-[0.4em]">
            Loading Sales Menu...
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 overflow-y-auto pr-1 scrollbar-hide flex-1 pb-8">
            {filteredProducts.map((product) => (
              <motion.div
                layout
                key={product.id}
                onClick={() => addToCart(product)}
                className="glass-card rounded-3xl flex flex-col justify-between p-6 border border-white/5 group relative bg-white/[0.02] hover:bg-gold-vibrant/10 transition-all cursor-pointer select-none"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <div>
                  <div className="flex justify-between items-start mb-3 gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.3em] italic">
                        {product.category_name || 'Menu Item'}
                      </span>
                      <h3 className="text-lg font-bold text-white tracking-tight leading-tight group-hover:text-gold-vibrant transition-colors">
                        {product.name}
                      </h3>
                    </div>
                    <div className="bg-gold-vibrant/10 px-3 py-1.5 rounded-xl border border-gold-vibrant/25 shrink-0">
                      <span className="text-gold-vibrant text-xs font-black">
                        {formatCurrency(product.price, 0)}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-white/35 leading-relaxed line-clamp-2 mb-5">
                    {product.description || 'Freshly prepared item'}
                  </p>
                </div>

                <div className="w-full bg-white/5 text-white/50 py-2.5 rounded-xl font-black tracking-[0.2em] text-[10px] uppercase flex items-center justify-center gap-2 group-hover:bg-gold-vibrant group-hover:text-black transition-all">
                  <Plus size={12} strokeWidth={3} /> Add to Sale
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Cart Sidebar */}
      <div className="xl:col-span-4 glass-card rounded-3xl shadow-[0_40px_100px_rgba(0,0,0,0.5)] flex flex-col border border-white/10 relative overflow-hidden">
        <div className="p-6 border-b border-white/5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/5 flex items-center justify-center text-gold-vibrant border border-white/10">
              <ShoppingCart size={20} />
            </div>
            <div>
              <h2 className="text-white text-xl font-serif font-black italic tracking-tight leading-none">
                Active Sale
              </h2>
              <span className="text-[8px] text-white/30 font-black uppercase tracking-[0.4em]">
                POS Checkout
              </span>
            </div>
          </div>
          <div className="bg-gold-vibrant/10 border border-gold-vibrant/20 px-3.5 py-1.5 rounded-xl">
            <span className="text-gold-vibrant text-[10px] font-black uppercase tracking-widest">
              {cart.reduce((s, i) => s + i.quantity, 0)} Units
            </span>
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 max-h-[340px] scrollbar-hide">
          <AnimatePresence>
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-white/15 gap-4">
                <ShoppingCart size={52} strokeWidth={1} />
                <p className="font-black tracking-[0.5em] text-[10px] uppercase text-center">
                  Tap items to add
                </p>
              </div>
            ) : (
              cart.map((item) => {
                const lineTotal = (Number(item.price) || 0) * item.quantity;
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="flex flex-col gap-2.5 bg-white/[0.02] p-4 rounded-2xl border border-white/5 hover:border-gold-vibrant/25 transition-all"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h4 className="font-bold text-white text-sm leading-tight uppercase">{item.name}</h4>
                        <span className="text-[10px] text-white/40">
                          {formatCurrency(item.price, 0)} / unit
                          {Number(item.price) !== item.defaultPrice && (
                            <span className="ml-1.5 text-amber-400">(adjusted)</span>
                          )}
                        </span>
                      </div>
                      <p className="text-gold-vibrant font-black text-sm shrink-0">
                        {formatCurrency(lineTotal, 0)}
                      </p>
                    </div>

                    {item.editingPrice && (
                      <div className="flex items-center gap-2 bg-black/50 p-2 rounded-xl border border-gold-vibrant/30">
                        <span className="text-[9px] font-black uppercase text-gold-vibrant">Price:</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          value={item.price}
                          onChange={(e) => updateCartItemPrice(item.id, e.target.value)}
                          className="w-24 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => toggleEditItemPrice(item.id)}
                          className="ml-auto px-2.5 py-1 rounded-lg bg-gold-vibrant text-black text-[9px] font-black uppercase"
                        >
                          Done
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-black/40 rounded-xl border border-white/10 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          className="p-2 hover:bg-gold-vibrant hover:text-black transition-all text-white/50"
                        >
                          <Minus size={12} strokeWidth={3} />
                        </button>
                        <span className="font-black text-xs px-2.5 text-white w-8 text-center">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          className="p-2 hover:bg-gold-vibrant hover:text-black transition-all text-white/50"
                        >
                          <Plus size={12} strokeWidth={3} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleEditItemPrice(item.id)}
                        title="Adjust item price for this sale"
                        className="px-2.5 py-2 rounded-xl bg-white/5 border border-white/10 text-[9px] font-bold uppercase text-white/50 hover:text-gold-vibrant flex items-center gap-1"
                      >
                        <Edit3 size={11} /> Price
                      </button>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="ml-auto p-2 rounded-xl text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-all"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>

        {/* Checkout Controls */}
        <div className="p-6 bg-white/[0.02] border-t border-white/5 mt-auto space-y-4">
          <div className="bg-black/40 p-5 rounded-3xl border border-white/10 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[9px] font-black uppercase tracking-widest text-white/40 flex items-center gap-1 mb-1">
                  <Calendar size={10} /> Sale Date
                </label>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-gold-vibrant/50"
                />
              </div>

              <div>
                <label className="text-[9px] font-black uppercase tracking-widest text-white/40 block mb-1">
                  Payment
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'cash', icon: Banknote, label: 'Cash' },
                    { id: 'card', icon: CreditCard, label: 'Card' },
                    { id: 'online', icon: Smartphone, label: 'QR' }
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`py-2 rounded-xl text-[9px] font-black uppercase flex flex-col items-center gap-0.5 border transition-all ${
                        paymentMethod === pm.id
                          ? 'bg-gold-vibrant text-black border-gold-vibrant'
                          : 'bg-white/5 text-white/40 border-white/10 hover:text-white'
                      }`}
                    >
                      <pm.icon size={12} />
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-between text-xs font-bold text-white/50">
              <span>Subtotal</span>
              <span className="text-white">{formatCurrency(subtotal, 0)}</span>
            </div>

            <div className="flex justify-between items-center py-2 border-y border-white/5">
              <div>
                <span className="text-[10px] font-black text-gold-vibrant uppercase tracking-widest block">
                  5% Member Discount
                </span>
                {discountApplied && (
                  <span className="text-[10px] text-emerald-400 font-semibold">
                    - {formatCurrency(discountAmount, 0)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDiscountApplied(!discountApplied)}
                className={`w-12 h-6 rounded-full transition-all relative ${
                  discountApplied ? 'bg-gold-vibrant' : 'bg-white/10'
                }`}
              >
                <div
                  className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                    discountApplied ? 'right-0.5 bg-black' : 'left-0.5 bg-white/30'
                  }`}
                />
              </button>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-white/50 font-bold">Amt Received (Rs.)</span>
              <input
                type="number"
                min="0"
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                placeholder={String(total)}
                className="w-28 bg-black/60 border border-white/10 text-white px-3 py-1.5 rounded-xl text-right font-bold outline-none focus:border-gold-vibrant/50"
              />
            </div>

            {amountReceived !== '' && (
              <div className="flex justify-between items-center text-xs">
                <span className="text-white/40">Balance Change</span>
                <span className={`font-black ${receivedNum >= total ? 'text-emerald-400' : 'text-red-400'}`}>
                  {receivedNum >= total
                    ? formatCurrency(receivedNum - total, 0)
                    : `Short by ${formatCurrency(total - receivedNum, 0)}`}
                </span>
              </div>
            )}

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional order note..."
              className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-[11px] text-white placeholder:text-white/25 outline-none"
            />

            <div className="pt-3 border-t border-white/10 flex justify-between items-end">
              <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.4em]">Total</span>
              <p className="text-4xl font-serif font-black italic text-gold-vibrant leading-none">
                {formatCurrency(total, 0)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={handleCheckout}
            className={`w-full py-5 rounded-2xl text-xs font-black uppercase flex items-center justify-center gap-3 transition-all tracking-[0.35em] ${
              cart.length > 0 && !isSubmitting
                ? 'bg-gold-vibrant text-black hover:brightness-110 shadow-[0_20px_50px_rgba(238,193,112,0.25)] gold-glow'
                : 'bg-white/5 text-white/20 cursor-not-allowed'
            }`}
          >
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : null}
            {isSubmitting ? 'Processing Sale...' : 'Complete Sale'}
          </button>
        </div>
      </div>

      {/* Quick Add Sale Item Modal */}
      <AnimatePresence>
        {quickAddOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setQuickAddOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-md bg-[#0C0C0C] border border-white/10 rounded-[32px] p-8 shadow-2xl"
            >
              <h3 className="text-2xl font-serif font-black italic text-white uppercase mb-5">
                Quick Add Sale Item
              </h3>
              <form onSubmit={handleQuickAddItem} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Item Name *</label>
                  <input
                    type="text"
                    value={quickItem.name}
                    onChange={(e) => setQuickItem({ ...quickItem, name: e.target.value })}
                    placeholder="e.g. Pistachio Royal Shake"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Price (Rs.) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={quickItem.price}
                      onChange={(e) => setQuickItem({ ...quickItem, price: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Category</label>
                    <select
                      value={quickItem.category_id}
                      onChange={(e) => setQuickItem({ ...quickItem, category_id: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    >
                      {categoriesList.map((c) => (
                        <option key={c.id} value={c.id} className="bg-black">
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(false)}
                    className="flex-1 py-3 rounded-xl bg-white/5 text-white/60 text-[10px] font-black uppercase"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={quickSaving}
                    className="flex-1 py-3 rounded-xl bg-gold-vibrant text-black text-[10px] font-black uppercase"
                  >
                    {quickSaving ? 'Adding...' : 'Add & Select'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <AnimatePresence>
        {isCheckingOut && receiptSnapshot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-6 backdrop-blur-3xl bg-black/80"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 20 }}
              className="w-full max-w-lg bg-[#0A0A0A] border border-white/10 rounded-[36px] p-10 shadow-2xl relative flex flex-col max-h-[90vh]"
            >
              <div className="text-center mb-6">
                <div className="w-14 h-14 bg-gold-vibrant/10 rounded-full flex items-center justify-center mx-auto mb-3 border border-gold-vibrant/25">
                  <Check size={28} className="text-gold-vibrant" strokeWidth={3} />
                </div>
                <h2 className="text-3xl font-serif font-black italic text-white">Sale Recorded.</h2>
                <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.35em] mt-1">
                  #ORD-{String(receiptSnapshot.orderId).padStart(3, '0')} • {receiptSnapshot.orderDate} • {receiptSnapshot.paymentMethod.toUpperCase()}
                </p>
              </div>

              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 mb-6 overflow-y-auto flex-1 space-y-4">
                {receiptSnapshot.items.map((item) => (
                  <div key={item.id} className="flex justify-between items-center text-xs">
                    <div>
                      <span className="font-bold text-white uppercase block">{item.name}</span>
                      <span className="text-[10px] text-white/40">
                        {item.quantity} × {formatCurrency(item.price, 0)}
                      </span>
                    </div>
                    <span className="font-black text-white/80">
                      {formatCurrency(item.price * item.quantity, 0)}
                    </span>
                  </div>
                ))}

                <div className="pt-4 border-t border-white/10 space-y-2 text-xs">
                  <div className="flex justify-between text-white/45">
                    <span>Subtotal</span>
                    <span>{formatCurrency(receiptSnapshot.subtotal, 0)}</span>
                  </div>
                  {receiptSnapshot.discountAmount > 0 && (
                    <div className="flex justify-between text-gold-vibrant">
                      <span>Member Discount (5%)</span>
                      <span>- {formatCurrency(receiptSnapshot.discountAmount, 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-end pt-2">
                    <span className="text-[10px] font-black text-gold-vibrant uppercase tracking-[0.4em]">
                      Total Paid
                    </span>
                    <span className="text-3xl font-serif font-black italic text-gold-vibrant">
                      {formatCurrency(receiptSnapshot.total, 0)}
                    </span>
                  </div>
                  {receiptSnapshot.amountReceived > 0 && (
                    <div className="pt-2 border-t border-white/5 flex justify-between text-emerald-400 text-[11px]">
                      <span>Change Returned</span>
                      <span>
                        {formatCurrency(Math.max(0, receiptSnapshot.amountReceived - receiptSnapshot.total), 0)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={() => {
                  setCart([]);
                  setAmountReceived('');
                  setNotes('');
                  setReceiptSnapshot(null);
                  setIsCheckingOut(false);
                  setDiscountApplied(false);
                }}
                className="w-full py-4 bg-gold-vibrant text-black rounded-2xl font-black uppercase text-xs tracking-[0.35em] hover:brightness-110"
              >
                New Sale Session
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default POSTerminal;
