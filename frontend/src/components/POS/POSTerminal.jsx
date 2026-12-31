import React, { useState, useEffect, useCallback } from 'react';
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
  Smartphone,
  X
} from 'lucide-react';
import { apiRequest, formatCurrency, getCachedApi, getTodayDateStr } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const POS_PRODUCTS_PATH = '/products?type=sellable&availableOnly=true';
const POS_CATEGORIES_PATH = '/categories';

const POSTerminal = ({ isActive = true }) => {
  const { notify } = useUI();
  const [products, setProducts] = useState(() => {
    const cached = getCachedApi(POS_PRODUCTS_PATH);
    return Array.isArray(cached) ? cached : [];
  });
  const [categoriesList, setCategoriesList] = useState(() => {
    const cached = getCachedApi(POS_CATEGORIES_PATH);
    return Array.isArray(cached) ? cached : [];
  });
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(() => !Array.isArray(getCachedApi(POS_PRODUCTS_PATH)));
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Mobile Menu vs Cart switcher (< lg screens)
  const [mobilePanel, setMobilePanel] = useState('menu'); // 'menu' | 'cart'

  // Cart & Checkout State
  const [cart, setCart] = useState([]);
  const [discountApplied, setDiscountApplied] = useState(false);
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [orderDate, setOrderDate] = useState(getTodayDateStr());
  const [notes, setNotes] = useState('');

  // Receipt Modal
  const [receiptSnapshot, setReceiptSnapshot] = useState(null);

  // Quick Add New Sale Item Modal
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickItem, setQuickItem] = useState({ name: '', price: '', category_id: '', unit: 'cup' });
  const [quickSaving, setQuickSaving] = useState(false);

  const fetchProducts = useCallback(async () => {
    setProducts((prev) => {
      if (prev.length === 0) setLoading(true);
      return prev;
    });
    try {
      const [prodData, catData] = await Promise.all([
        apiRequest(POS_PRODUCTS_PATH),
        apiRequest(POS_CATEGORIES_PATH)
      ]);
      setProducts(Array.isArray(prodData) ? prodData : []);
      setCategoriesList(Array.isArray(catData) ? catData : []);
      if (Array.isArray(catData) && catData.length > 0) {
        setQuickItem((prev) => (prev.category_id ? prev : { ...prev, category_id: String(catData[0].id) }));
      }
    } catch (error) {
      notify.error(error.message || 'Failed to load sellable items.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (isActive) {
      fetchProducts();
    }
  }, [isActive, fetchProducts]);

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
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, Math.min(1000, item.quantity + delta)) }
          : item
      )
    );
  };

  const updateCartItemPrice = (id, rawVal) => {
    setCart((prev) => prev.map((item) => (item.id === id ? { ...item, price: rawVal } : item)));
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

  const totalUnits = cart.reduce((s, i) => s + i.quantity, 0);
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
      return notify.error(
        `Amount received (${formatCurrency(receivedNum)}) cannot be less than total (${formatCurrency(total)}).`
      );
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

      setCart([]);
      setDiscountApplied(false);
      setAmountReceived('');
      setNotes('');
      setMobilePanel('menu');
      notify.success(`Sale #ORD-${String(data.orderId).padStart(3, '0')} completed!`);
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
      notify.success(`"${name}" added to menu and added to cart.`);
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
      (p.sku || '').toLowerCase().includes(search.trim().toLowerCase()) ||
      (p.category_name || '').toLowerCase().includes(search.trim().toLowerCase());
    return catMatch && searchMatch;
  });

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-4 lg:h-[calc(100vh-92px)] lg:overflow-hidden">
      {/* Mobile Menu / Cart Switcher */}
      <div className="lg:hidden bg-white border border-slate-200 rounded-xl p-1 grid grid-cols-2 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setMobilePanel('menu')}
          className={`py-2 rounded-lg text-xs font-bold transition ${
            mobilePanel === 'menu' ? 'bg-slate-900 text-white' : 'text-slate-600'
          }`}
        >
          Menu Items ({filteredProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel('cart')}
          className={`py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            mobilePanel === 'cart' ? 'bg-amber-500 text-slate-950' : 'text-slate-700'
          }`}
        >
          <ShoppingCart size={14} /> Cart ({totalUnits}) • {formatCurrency(total, 0)}
        </button>
      </div>

      {/* Left: Menu Catalog */}
      <div
        className={`${
          mobilePanel === 'menu' ? 'flex' : 'hidden lg:flex'
        } lg:col-span-7 xl:col-span-8 flex-col gap-3 min-h-0 h-full`}
      >
        <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-2xs flex flex-col gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[180px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items by name or SKU..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Plus size={14} /> New Item
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                  activeCategory === cat
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Tiles */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 scrollbar-thin pb-16 lg:pb-2">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-400">
              Loading items...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              No matching sellable items found.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredProducts.map((product) => {
                const inCart = cart.find((c) => c.id === product.id);
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addToCart(product)}
                    className={`text-left bg-white border rounded-xl p-3.5 flex flex-col justify-between transition group active:scale-[0.98] relative ${
                      inCart
                        ? 'border-amber-500 ring-1 ring-amber-400/50 shadow-xs'
                        : 'border-slate-200 hover:border-amber-500 hover:shadow-sm'
                    }`}
                  >
                    {inCart && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold tabular-nums">
                        ×{inCart.quantity}
                      </span>
                    )}
                    <div>
                      <span className="inline-block text-xs font-semibold uppercase tracking-wider text-slate-600 bg-slate-100 px-2 py-0.5 rounded mb-2">
                        {product.category_name || 'Item'}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700 leading-snug line-clamp-2 mb-1 pr-6">
                        {product.name}
                      </h3>
                      {product.description && (
                        <p className="text-xs text-slate-600 line-clamp-2 mb-2.5">{product.description}</p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between w-full">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(product.price, 0)}
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 group-hover:bg-amber-500 group-hover:text-slate-950 flex items-center justify-center transition">
                        <Plus size={14} strokeWidth={2.5} />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Mobile Cart Bar */}
        {cart.length > 0 && (
          <div className="lg:hidden fixed bottom-3 inset-x-3 z-40">
            <button
              type="button"
              onClick={() => setMobilePanel('cart')}
              className="w-full py-3.5 px-4 rounded-xl bg-slate-900 text-white shadow-xl flex items-center justify-between text-xs font-bold"
            >
              <span className="flex items-center gap-2">
                <ShoppingCart size={15} className="text-amber-400" />
                {totalUnits} item(s) in Cart
              </span>
              <span className="text-amber-400 font-extrabold">
                View Cart • {formatCurrency(total, 0)} →
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Right: Fixed-Structure Cart & Checkout Panel */}
      <div
        className={`${
          mobilePanel === 'cart' ? 'flex' : 'hidden lg:flex'
        } lg:col-span-5 xl:col-span-4 bg-white border border-slate-200 rounded-xl shadow-sm flex-col min-h-0 h-full overflow-hidden`}
      >
        {/* Fixed Header */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold">
            <ShoppingCart size={15} className="text-amber-400" />
            <span>Active Sale Cart</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold tabular-nums">
              {totalUnits}
            </span>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setDiscountApplied(false);
                setAmountReceived('');
              }}
              className="text-xs font-semibold text-red-300 hover:text-red-200"
            >
              Clear All
            </button>
          )}
        </div>

        {/* Independently Scrollable Cart Items (Never shifts header or checkout!) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5 scrollbar-thin">
          {cart.length === 0 ? (
            <div className="h-full min-h-[140px] flex flex-col items-center justify-center text-slate-400 gap-2 py-8">
              <ShoppingCart size={32} strokeWidth={1.5} />
              <p className="text-xs font-medium text-center">Tap any menu item to add to cart</p>
            </div>
          ) : (
            cart.map((item) => {
              const lineTotal = (Number(item.price) || 0) * item.quantity;
              return (
                <div key={item.id} className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/60">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-sm text-slate-900 truncate">{item.name}</h4>
                      <span className="text-xs text-slate-500">
                        {formatCurrency(item.price, 0)} each
                        {Number(item.price) !== item.defaultPrice && (
                          <span className="ml-1.5 text-amber-600 font-medium">(custom)</span>
                        )}
                      </span>
                    </div>
                    <span className="font-bold text-sm text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(lineTotal, 0)}
                    </span>
                  </div>

                  {item.editingPrice && (
                    <div className="flex items-center gap-2 bg-amber-50 p-2 rounded-lg border border-amber-200">
                      <span className="text-xs font-semibold text-amber-900">Price:</span>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        value={item.price}
                        onChange={(e) => updateCartItemPrice(item.id, e.target.value)}
                        className="w-24 bg-white border border-amber-300 rounded px-2 py-1 text-xs font-semibold text-slate-900 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => toggleEditItemPrice(item.id)}
                        className="ml-auto px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-semibold"
                      >
                        Done
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, -1)}
                        className="px-2.5 py-1.5 hover:bg-slate-100 text-slate-700"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-2.5 text-xs font-bold text-slate-900 tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, 1)}
                        className="px-2.5 py-1.5 hover:bg-slate-100 text-slate-700"
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleEditItemPrice(item.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-100 flex items-center gap-1"
                    >
                      <Edit3 size={11} /> Price
                    </button>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Fixed Bottom Checkout Dock */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-200 space-y-2.5 shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 mb-1">
                <Calendar size={11} /> Sale Date
              </label>
              <input
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Payment</label>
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
                    className={`py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 border ${
                      paymentMethod === pm.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <pm.icon size={11} />
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold tabular-nums">{formatCurrency(subtotal, 0)}</span>
            </div>

            <div className="flex justify-between items-center py-1 border-y border-slate-100">
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={discountApplied}
                  onChange={(e) => setDiscountApplied(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                5% Member Discount
              </label>
              {discountApplied && (
                <span className="text-emerald-700 font-semibold tabular-nums">
                  - {formatCurrency(discountAmount, 0)}
                </span>
              )}
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-600 font-medium">Cash Received</span>
              <input
                type="number"
                min="0"
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                placeholder={String(total)}
                className="w-24 bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-right font-semibold text-slate-900 outline-none focus:border-amber-500"
              />
            </div>

            {amountReceived !== '' && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Change</span>
                <span className={`font-bold tabular-nums ${receivedNum >= total ? 'text-emerald-600' : 'text-red-600'}`}>
                  {receivedNum >= total
                    ? formatCurrency(receivedNum - total, 0)
                    : `Short ${formatCurrency(total - receivedNum, 0)}`}
                </span>
              </div>
            )}

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-800 placeholder:text-slate-400 outline-none"
            />

            <div className="pt-1.5 border-t border-slate-200 flex justify-between items-center">
              <span className="text-xs font-bold text-slate-700 uppercase">Total Payable</span>
              <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(total, 0)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={handleCheckout}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : null}
            {isSubmitting ? 'Processing...' : `Complete Sale — ${formatCurrency(total, 0)}`}
          </button>
        </div>
      </div>

      {/* Quick Add New Sale Item Modal */}
      {quickAddOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div onClick={() => setQuickAddOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">Quick Add Sale Item</h3>
              <button onClick={() => setQuickAddOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleQuickAddItem} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name *</label>
                <input
                  type="text"
                  value={quickItem.name}
                  onChange={(e) => setQuickItem({ ...quickItem, name: e.target.value })}
                  placeholder="e.g. Pistachio Shake"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Price (Rs.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={quickItem.price}
                    onChange={(e) => setQuickItem({ ...quickItem, price: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={quickItem.category_id}
                    onChange={(e) => setQuickItem({ ...quickItem, category_id: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  >
                    {categoriesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickSaving}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {quickSaving ? 'Adding...' : 'Add & Select'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptSnapshot && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="text-center pb-4 border-b border-slate-200">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                <Check size={24} strokeWidth={3} />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Sale Completed</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                #ORD-{String(receiptSnapshot.orderId).padStart(3, '0')} • {receiptSnapshot.orderDate} •{' '}
                {receiptSnapshot.paymentMethod.toUpperCase()}
              </p>
            </div>

            <div className="py-4 overflow-y-auto flex-1 space-y-2.5">
              {receiptSnapshot.items.map((item) => (
                <div key={item.id} className="flex justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{item.name}</p>
                    <p className="text-slate-500">
                      {item.quantity} × {formatCurrency(item.price, 0)}
                    </p>
                  </div>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatCurrency(item.price * item.quantity, 0)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(receiptSnapshot.subtotal, 0)}</span>
              </div>
              {receiptSnapshot.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Member Discount (5%)</span>
                  <span>- {formatCurrency(receiptSnapshot.discountAmount, 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 pt-1">
                <span>Total Paid</span>
                <span className="tabular-nums">{formatCurrency(receiptSnapshot.total, 0)}</span>
              </div>
              {receiptSnapshot.amountReceived > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Change Returned</span>
                  <span>{formatCurrency(Math.max(0, receiptSnapshot.amountReceived - receiptSnapshot.total), 0)}</span>
                </div>
              )}
            </div>

            <button
              onClick={() => setReceiptSnapshot(null)}
              className="mt-5 w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs uppercase tracking-wider"
            >
              Done / Next Customer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default POSTerminal;
