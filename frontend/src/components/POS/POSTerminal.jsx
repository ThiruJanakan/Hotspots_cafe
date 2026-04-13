import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingCart, Plus, Minus, Trash2, Check, ShoppingBag } from 'lucide-react';

const POSTerminal = () => {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [amountReceived, setAmountReceived] = useState(0);
  const [latestOrderId, setLatestOrderId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/products');
        const data = await response.json();
        if (Array.isArray(data)) {
          setProducts(data);
        } else {
          console.error('API error:', data);
          setProducts([]);
        }
      } catch (error) {
        console.error('Error fetching products:', error);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  const categories = ['All', ...new Set(products.map(p => p.category_name || p.category))];

  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const removeFromCart = (id) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const updateQuantity = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const total = subtotal;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    try {
      // Send to Backend
      const response = await fetch('http://localhost:5000/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          total_price: total
        })
      });

      if (!response.ok) throw new Error('Failed to save order');
      const data = await response.json();

      // Show Receipt
      setLatestOrderId(data.orderId);
      setIsCheckingOut(true);
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Failed to save order. Please check if the backend server is running.');
    }
  };

  const filteredProducts = activeCategory === 'All' ? products : products.filter(p => (p.category_name || p.category) === activeCategory);

  return (
    <div className="grid grid-cols-12 gap-10 h-full relative">
      {/* Products Grid */}
      <div className="col-span-8 flex flex-col gap-10 h-full overflow-hidden">
        <div className="flex gap-4 overflow-x-auto pb-6 scrollbar-hide shrink-0 px-2">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-10 py-5 rounded-3xl font-black transition-all text-[10px] tracking-[0.4em] uppercase border ${activeCategory === cat ? 'bg-gold-vibrant text-black border-gold-vibrant shadow-[0_15px_30px_rgba(238,193,112,0.3)] scale-[1.02] gold-glow' : 'bg-white/[0.03] text-white/40 border-white/5 hover:border-white/10 hover:bg-white/[0.05] hover:text-white'}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-6 overflow-y-auto pr-2 scrollbar-hide flex-1 pb-16">
          {filteredProducts.map(product => (
            <motion.div
              layout
              key={product.id}
              onClick={() => addToCart(product)}
              className="glass-card rounded-3xl flex flex-col p-6 border border-white/5 group relative bg-white/[0.02] hover:bg-gold-vibrant/10 transition-all cursor-pointer select-none"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-gold/40 uppercase tracking-[0.3em] italic">
                    {product.category_name}
                  </span>
                  <h3 className="text-lg font-bold text-white tracking-tight leading-tight group-hover:text-gold-vibrant transition-colors">
                    {product.name}
                  </h3>
                </div>
                <div className="bg-gold-vibrant/10 px-3 py-1 rounded-lg border border-gold-vibrant/20">
                  <span className="text-gold-vibrant text-xs font-black">Rs. {Number(product.price).toFixed(0)}</span>
                </div>
              </div>
              
              <p className="text-[10px] text-white/30 font-medium leading-relaxed line-clamp-2 h-8 mb-6 uppercase tracking-widest italic text-ellipsis overflow-hidden">
                {product.description}
              </p>

              <div className="w-full bg-white/5 text-white/40 py-3 rounded-xl font-black tracking-[0.2em] text-[10px] uppercase flex items-center justify-center gap-2 group-hover:bg-gold-vibrant group-hover:text-black transition-all">
                <Plus size={12} strokeWidth={3} /> Quick Add
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Cart Sidebar */}
      <div className="col-span-4 glass-card rounded-3xl shadow-[0_40px_100px_rgba(0,0,0,0.5)] flex flex-col h-full border border-white/10 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-gold-vibrant/5 to-transparent pointer-events-none" />

        <div className="p-10 border-b border-white/5 flex justify-between items-center relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-gold-vibrant border border-white/10 shadow-inner">
              <ShoppingCart size={22} />
            </div>
            <div className="flex flex-col">
              <h2 className="text-white text-2xl font-serif font-black italic tracking-tighter leading-none">Active Mix</h2>
              <span className="text-[8px] text-white/20 font-black uppercase tracking-[0.6em] mt-2 italic">Current Selection</span>
            </div>
          </div>
          <div className="bg-gold-vibrant/10 border border-gold-vibrant/20 px-4 py-2 rounded-xl">
             <span className="text-gold-vibrant text-[10px] font-black uppercase tracking-widest">
              {cart.reduce((s, i) => s + i.quantity, 0)} Units
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-10 flex flex-col gap-8 scrollbar-hide relative z-10">
          <AnimatePresence>
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-white/5 gap-8">
                <ShoppingCart size={80} strokeWidth={0.5} className="opacity-40" />
                <p className="font-black text-white/10 tracking-[1em] text-[10px] uppercase italic text-center">Awaiting <br /> Order...</p>
              </div>
            ) : (
              cart.map(item => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="flex flex-col gap-2 bg-white/[0.02] p-5 rounded-[24px] group border border-white/5 hover:border-gold-vibrant/20 hover:bg-white/[0.04] transition-all"
                >
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-white text-base leading-tight uppercase truncate mr-4">{item.name}</h4>
                    <p className="text-gold-vibrant font-black text-sm tracking-tighter">Rs. {(item.price * item.quantity).toFixed(0)}</p>
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center bg-black/40 rounded-xl border border-white/10 overflow-hidden shadow-inner">
                      <button onClick={(e) => { e.stopPropagation(); updateQuantity(item.id, -1); }} className="p-2 px-3 hover:bg-gold-vibrant hover:text-black transition-all text-white/40"><Minus size={12} strokeWidth={3} /></button>
                      <span className="font-black text-xs px-2 text-white/80 w-8 text-center tracking-tighter">{item.quantity}</span>
                      <button onClick={(e) => { e.stopPropagation(); updateQuantity(item.id, 1); }} className="p-2 px-3 hover:bg-gold-vibrant hover:text-black transition-all text-white/40"><Plus size={12} strokeWidth={3} /></button>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); removeFromCart(item.id); }} className="ml-auto w-10 h-10 rounded-xl flex items-center justify-center text-white/10 hover:text-red-500 hover:bg-red-500/5 transition-all border border-white/5 opacity-0 group-hover:opacity-100">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>

        <div className="p-10 bg-white/[0.02] border-t border-white/5 relative z-10 mt-auto">
          <div className="space-y-6 mb-12 bg-black/40 p-8 rounded-[40px] border border-white/10 shadow-inner">
            <div className="flex justify-between text-[11px] font-black text-white/30 uppercase tracking-[0.4em]">
              <span>Base Subtotal</span>
              <span className="text-white">Rs. {subtotal.toFixed(0)}</span>
            </div>
            <div className="flex justify-between items-center text-[11px] font-black uppercase tracking-[0.4em]">
              <span className="text-gold-vibrant/60 italic">Amt Received</span>
              <input 
                type="number" 
                min="0" 
                value={amountReceived || ''} 
                onChange={(e) => setAmountReceived(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-24 bg-black/60 border border-white/10 text-white px-4 py-2 rounded-xl text-center font-black focus:border-gold-vibrant/50 outline-none shadow-inner"
              />
            </div>
            {amountReceived > 0 && (
              <div className="flex justify-between items-center text-[11px] font-black uppercase tracking-[0.4em] pt-2">
                <span className="text-white/40">Balance to Give</span>
                <span className={`text-lg font-bold tracking-tighter ${amountReceived - total >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  Rs. {Math.max(0, amountReceived - total).toFixed(0)}
                </span>
              </div>
            )}
            <div className="pt-6 border-t border-white/10 flex justify-between items-end">
              <span className="text-[12px] font-black text-white/40 uppercase tracking-[0.6em] mb-4">Total Amount</span>
              <div className="text-right">
                <p className="text-5xl font-serif font-black italic text-gold-vibrant leading-none tracking-tighter">Rs. {total.toFixed(0)}</p>
              </div>
            </div>
          </div>
          <button
            disabled={cart.length === 0}
            onClick={handleCheckout}
            className={`w-full py-8 rounded-[32px] text-[14px] font-black uppercase flex items-center justify-center gap-4 transition-all shadow-[0_30px_70px_rgba(238,193,112,0.3)] tracking-[0.4em] select-none ${cart.length > 0 ? 'bg-gold-vibrant text-black hover:scale-[1.02] active:scale-95 gold-glow' : 'bg-white/5 text-white/10 cursor-not-allowed grayscale'}`}
          >
            Authenticate Paymnt
          </button>
        </div>
      </div>

      {/* Bill/Receipt Overlay */}
      <AnimatePresence>
        {isCheckingOut && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-8 backdrop-blur-3xl bg-black/80"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-lg bg-[#0A0A0A] rounded-[60px] border border-white/10 p-16 shadow-[0_50px_100px_rgba(0,0,0,1)] relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-gold-vibrant/5 blur-[100px] rounded-full" />
              
              <div className="relative z-10 text-center mb-12">
                <div className="w-20 h-20 bg-gold-vibrant/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-gold-vibrant/20">
                  <Check size={40} className="text-gold-vibrant" strokeWidth={3} />
                </div>
                <h2 className="text-4xl font-serif font-black italic text-white tracking-tighter mb-2 italic">Session Secured.</h2>
                <p className="text-[10px] text-white/30 font-black uppercase tracking-[0.4em]">Transaction Hash: #ORD-{String(latestOrderId || 0).padStart(3, '0')}</p>
              </div>

              <div className="bg-white/[0.02] border border-white/5 rounded-[40px] p-10 mb-12 overflow-y-auto max-h-[300px] scrollbar-hide">
                <p className="text-[10px] font-black text-gold/40 uppercase tracking-[0.5em] mb-8 text-center italic">Artisan Receipt</p>
                <div className="space-y-6 mb-10">
                  {cart.map(item => (
                    <div key={item.id} className="flex justify-between items-center text-sm">
                      <div className="flex flex-col">
                        <span className="font-bold text-white uppercase tracking-wider">{item.name}</span>
                        <span className="text-[10px] text-white/30 font-black italic uppercase">Qty: {item.quantity}</span>
                      </div>
                      <span className="font-black text-white/60 tracking-tight">Rs. {(item.price * item.quantity).toFixed(0)}</span>
                    </div>
                  ))}
                </div>
                
                <div className="pt-8 border-t border-white/10 space-y-4">
                  <div className="flex justify-between text-[11px] font-black text-white/30 uppercase tracking-[0.3em]">
                    <span>Subtotal</span>
                    <span>Rs. {subtotal.toFixed(0)}</span>
                  </div>
                  <div className="flex justify-between items-end pt-4">
                    <span className="text-[10px] font-black text-gold-vibrant uppercase tracking-[0.6em]">Final Amount</span>
                    <span className="text-4xl font-serif font-black italic text-gold-vibrant tracking-tighter">Rs. {total.toFixed(0)}</span>
                  </div>
                  
                  {amountReceived > 0 && (
                    <div className="pt-4 space-y-2 border-t border-white/5 mt-4">
                      <div className="flex justify-between text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">
                        <span>Amount Received</span>
                        <span>Rs. {amountReceived.toFixed(0)}</span>
                      </div>
                      <div className="flex justify-between text-[10px] font-black text-green-500 uppercase tracking-[0.3em]">
                        <span>Balance Returned</span>
                        <span>Rs. {Math.max(0, amountReceived - total).toFixed(0)}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={() => {
                  setCart([]);
                  setAmountReceived(0);
                  setLatestOrderId(null);
                  setIsCheckingOut(false);
                }}
                className="w-full py-8 bg-gold-vibrant text-black rounded-[32px] font-black uppercase text-[14px] tracking-[0.5em] shadow-[0_20px_60px_rgba(238,193,112,0.3)] hover:scale-[1.02] active:scale-95 transition-all gold-glow"
              >
                Next Session
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default POSTerminal;
