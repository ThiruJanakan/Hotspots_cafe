import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, Check, X, RefreshCw, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const MenuManagement = () => {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [editForm, setEditForm] = useState({ name: '', price: '', description: '', category_id: 1 });
    const [isAdding, setIsAdding] = useState(false);
    const [newForm, setNewForm] = useState({ name: '', price: '', description: '', category_id: 1, image_url: 'default.png' });

    const API_URL = 'http://localhost:5000/api/products';
    const CAT_URL = 'http://localhost:5000/api/categories'; // Note: Need to create this endpoint

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const pResponse = await fetch(API_URL);
            const pData = await pResponse.json();
            if (Array.isArray(pData)) {
                setProducts(pData);
            } else {
                console.error('API products error:', pData);
                setProducts([]);
            }

            // Fetch categories if endpoint exists, otherwise fallback to defaults
            try {
                const cResponse = await fetch(CAT_URL);
                if (cResponse.ok) {
                    const cData = await cResponse.json();
                    if (Array.isArray(cData)) {
                        setCategories(cData);
                    } else {
                        setCategories([
                            { id: 1, name: 'Classic' },
                            { id: 2, name: 'Premium' },
                            { id: 3, name: 'Bubble Tea' },
                            { id: 4, name: 'Sweet Paani Poori' }
                        ]);
                    }
                } else {
                    setCategories([
                        { id: 1, name: 'Classic' },
                        { id: 2, name: 'Premium' },
                        { id: 3, name: 'Bubble Tea' },
                        { id: 4, name: 'Sweet Paani Poori' }
                    ]);
                }
            } catch (e) {
                setCategories([
                    { id: 1, name: 'Classic' },
                    { id: 2, name: 'Premium' },
                    { id: 3, name: 'Bubble Tea' },
                    { id: 4, name: 'Sweet Paani Poori' }
                ]);
            }
        } catch (error) {
            console.error('Error fetching products:', error);
            setProducts([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    const handleAdd = async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newForm)
            });
            if (response.ok) {
                setIsAdding(false);
                setNewForm({ name: '', price: '', description: '', category_id: 1, image_url: 'default.png' });
                fetchProducts();
            }
        } catch (error) {
            console.error('Error adding product:', error);
        }
    };

    const handleUpdate = async (id) => {
        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editForm)
            });
            if (response.ok) {
                setEditingId(null);
                fetchProducts();
            }
        } catch (error) {
            console.error('Error updating product:', error);
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this item?')) {
            try {
                const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
                if (response.ok) {
                    fetchProducts();
                }
            } catch (error) {
                console.error('Error deleting product:', error);
            }
        }
    };

    const startEdit = (product) => {
        setEditingId(product.id);
        setEditForm({ 
            name: product.name, 
            price: product.price, 
            description: product.description, 
            category_id: product.category_id || 1 
        });
    };

    return (
        <div className="flex flex-col gap-12 h-full pb-32">
            
            {/* 1. Header Section */}
            <div className="flex justify-between items-end">
                <div>
                    <div className="flex items-center gap-4 mb-4">
                        <div className="w-14 h-14 bg-gold-vibrant/10 border border-gold-vibrant/30 rounded-2xl flex items-center justify-center text-gold-vibrant shadow-inner gold-glow">
                            <Layers size={28} />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black text-gold/40 uppercase tracking-[0.6em] mb-2 leading-none">Curation Hub</span>
                            <h1 className="text-5xl font-serif font-black italic tracking-tighter text-white uppercase leading-none">Menu <span className="text-gold-vibrant not-italic">Mastery.</span></h1>
                        </div>
                    </div>
                    <p className="text-white/20 font-black tracking-[0.4em] text-[10px] uppercase px-1 italic">Managing the fine selection of MR. SHAKERS</p>
                </div>
                <button 
                    onClick={() => setIsAdding(true)}
                    className="bg-gold-vibrant text-black px-10 py-5 rounded-[22px] font-black text-[10px] uppercase tracking-[0.4em] hover:scale-[1.05] transition-all shadow-[0_20px_60px_rgba(238,193,112,0.4)] flex items-center gap-4 gold-glow border-none"
                >
                    <Plus size={18} strokeWidth={4} /> Craft New Asset
                </button>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-40 gap-8">
                    <RefreshCw className="animate-spin text-gold-vibrant opacity-30" size={64} strokeWidth={1} />
                    <p className="text-white/10 font-black tracking-[1em] text-[10px] uppercase animate-pulse leading-none">Refreshing Collection...</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                    <AnimatePresence>
                        {isAdding && (
                            <motion.div 
                                initial={{ opacity: 0, y: 30, scale: 0.9 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="glass-card rounded-[48px] p-10 flex flex-col gap-10 border border-gold-vibrant/20 shadow-3xl bg-gold-vibrant/[0.02]"
                            >
                                <div className="flex justify-between items-center relative">
                                    <div className="w-full text-center">
                                        <h3 className="font-serif font-black italic uppercase text-[10px] tracking-[0.6em] text-gold-vibrant">Initializing Creation</h3>
                                        <div className="h-px w-12 bg-gold-vibrant/20 mx-auto mt-4" />
                                    </div>
                                    <button onClick={() => setIsAdding(false)} className="absolute right-0 text-white/20 hover:text-red-500 transition-colors"><X size={20} /></button>
                                </div>
                                <form onSubmit={handleAdd} className="space-y-6">
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-black uppercase tracking-[0.2em] text-gold-vibrant/70 ml-2">Gourmet Name</label>
                                        <input 
                                            type="text" placeholder="e.g. Midnight Oreo" required
                                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 font-black text-xs text-white placeholder:text-white/20 focus:border-gold-vibrant/50 outline-none transition-all shadow-inner"
                                            value={newForm.name} onChange={e => setNewForm({...newForm, name: e.target.value})}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-black uppercase tracking-[0.2em] text-gold-vibrant/70 ml-2">Signature Price (Rs.)</label>
                                        <input 
                                            type="number" step="0.01" placeholder="0.00" required
                                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 font-black text-xs text-white placeholder:text-white/20 focus:border-gold-vibrant/50 outline-none transition-all shadow-inner"
                                            value={newForm.price} onChange={e => setNewForm({...newForm, price: e.target.value})}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-black uppercase tracking-[0.2em] text-gold-vibrant/70 ml-2">Artisan Description</label>
                                        <textarea 
                                            placeholder="Describe the masterpiece..."
                                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 font-black text-xs text-white placeholder:text-white/20 focus:border-gold-vibrant/50 outline-none transition-all shadow-inner h-32 resize-none"
                                            value={newForm.description} onChange={e => setNewForm({...newForm, description: e.target.value})}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-black uppercase tracking-[0.2em] text-gold-vibrant/70 ml-2">Menu Collection</label>
                                        <select 
                                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-5 font-black text-xs text-white focus:border-gold-vibrant/50 outline-none transition-all shadow-inner appearance-none"
                                            value={newForm.category_id} onChange={e => setNewForm({...newForm, category_id: e.target.value})}
                                        >
                                            {categories.map(cat => (
                                                <option key={cat.id} value={cat.id} className="bg-black text-white">{cat.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <button type="submit" className="w-full bg-gold-vibrant text-black py-5 rounded-2xl font-black uppercase text-[11px] tracking-[0.5em] hover:scale-[1.02] active:scale-95 transition-all shadow-[0_20px_50px_rgba(238,193,112,0.3)] gold-glow border-none mt-6">
                                        Finalize Asset
                                    </button>
                                </form>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {products.map(product => (
                        <div key={product.id} className="glass-card rounded-[48px] p-10 shadow-[0_40px_100px_rgba(0,0,0,0.5)] border border-white/5 hover:border-gold-vibrant/20 transition-all hover:-translate-y-2 relative group flex flex-col h-full bg-white/[0.01]">
                            {editingId === product.id ? (
                                <div className="space-y-6 flex-1 flex flex-col justify-center">
                                    <div className="w-full text-center mb-4">
                                        <h3 className="font-serif font-black italic uppercase text-[9px] tracking-[0.6em] text-gold-vibrant">Alter Session</h3>
                                    </div>
                                    <input 
                                        className="w-full bg-black/40 border border-white/5 rounded-xl px-5 py-4 font-black text-[10px] text-white focus:border-gold-vibrant/50 transition-all outline-none"
                                        value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})}
                                    />
                                    <input 
                                        className="w-full bg-black/40 border border-white/5 rounded-xl px-5 py-4 font-black text-[10px] text-white focus:border-gold-vibrant/50 transition-all outline-none"
                                        type="number" step="0.01"
                                        value={editForm.price} onChange={e => setEditForm({...editForm, price: e.target.value})}
                                    />
                                    <select 
                                        className="w-full bg-black/40 border border-white/5 rounded-xl px-5 py-4 font-black text-[10px] text-white focus:border-gold-vibrant/50 outline-none transition-all appearance-none"
                                        value={editForm.category_id} onChange={e => setEditForm({...editForm, category_id: e.target.value})}
                                    >
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.id} className="bg-black text-white">{cat.name}</option>
                                        ))}
                                    </select>
                                    <div className="flex gap-4 mt-6">
                                        <button onClick={() => handleUpdate(product.id)} className="flex-1 bg-gold-vibrant text-black py-4 rounded-xl font-black text-[9px] uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.02] transition-all"><Check size={14} strokeWidth={3} /> Commit</button>
                                        <button onClick={() => setEditingId(null)} className="flex-1 bg-white/5 text-white/40 py-4 rounded-xl font-black text-[9px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-white/10 transition-all">Cancel</button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="absolute top-8 right-8 flex gap-3 opacity-0 group-hover:opacity-100 transition-all duration-500 scale-90 group-hover:scale-100 origin-right">
                                        <button onClick={() => startEdit(product)} className="w-10 h-10 bg-white/[0.03] backdrop-blur-3xl rounded-xl text-gold-vibrant hover:bg-gold-vibrant hover:text-black transition-all border border-white/10 flex items-center justify-center"><Edit2 size={16} /></button>
                                        <button onClick={() => handleDelete(product.id)} className="w-10 h-10 bg-white/[0.03] backdrop-blur-3xl rounded-xl text-red-500/60 hover:bg-red-500 hover:text-white transition-all border border-white/10 flex items-center justify-center"><Trash2 size={16} /></button>
                                    </div>
                                    
                                    <div className="mb-10 flex flex-col text-center">
                                        <div className="mx-auto mb-6">
                                             <span className="text-[8px] font-black uppercase text-gold-vibrant tracking-[0.5em] bg-gold-vibrant/5 border border-gold-vibrant/20 px-4 py-2 rounded-full leading-none italic shadow-inner">
                                                {product.category_name || 'CLASSIC COLLECTION'}
                                            </span>
                                        </div>
                                        <h3 className="text-3xl font-serif font-black italic tracking-tighter text-white uppercase group-hover:text-gold-vibrant transition-colors leading-tight mb-2">{product.name}</h3>
                                        <div className="h-px w-8 bg-white/20 mx-auto mt-2 mb-4" />
                                        <div className="flex flex-col items-center">
                                            <p className="text-[8px] font-black text-white/50 uppercase tracking-[0.5em] mb-2 leading-none">Authentication Value</p>
                                            <p className="text-3xl font-serif font-black text-white tracking-tighter italic leading-none">Rs. {Number(product.price).toFixed(2)}</p>
                                        </div>
                                    </div>
                                    <p className="text-white/60 text-[10px] font-black leading-loose uppercase tracking-[0.4em] italic text-center px-4 line-clamp-3 mb-4">{product.description}</p>
                                    
                                    <div className="mt-auto pt-6 border-t border-white/10 text-center">
                                        <p className="text-[7px] font-black text-white/40 uppercase tracking-[1em] leading-none italic">Asset UID: {product.id.toString().padStart(4, '0')}</p>
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MenuManagement;
