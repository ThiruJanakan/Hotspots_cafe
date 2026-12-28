import React, { useState, useEffect, useRef } from 'react';
import { motion, useScroll, useTransform, useSpring, useInView } from 'framer-motion';
import { ArrowRight, MessageSquareHeart, Coffee, Play } from 'lucide-react';
import { apiRequest, formatCurrency } from '../../utils/api';

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=800&q=80';

const Instagram = ({ size = 24, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const Counter = ({ value, duration = 2 }) => {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });

  useEffect(() => {
    if (isInView) {
      let start = 0;
      const end = Math.max(parseInt(value, 10) || 1, 1);
      const totalMiliseconds = duration * 1000;
      const incrementTime = Math.max(Math.floor(totalMiliseconds / end), 20);

      const timer = setInterval(() => {
        start += 1;
        setCount(start);
        if (start >= end) clearInterval(timer);
      }, incrementTime);

      return () => clearInterval(timer);
    }
  }, [value, duration, isInView]);

  return <span ref={ref}>{count}</span>;
};

const MenuCard = ({ shake, index }) => {
  const cardRef = useRef(null);
  const [imgSrc, setImgSrc] = useState(shake.image_url || FALLBACK_IMAGE);
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start end', 'end start']
  });

  const y = useTransform(scrollYProgress, [0, 1], [0, index % 2 === 0 ? -50 : 50]);
  const opacity = useTransform(scrollYProgress, [0, 0.2, 0.8, 1], [0, 1, 1, 0]);

  return (
    <motion.div
      ref={cardRef}
      style={{ y, opacity }}
      whileHover={{ y: -10 }}
      className="group relative h-[500px] rounded-[40px] overflow-hidden glass-card cursor-pointer"
    >
      <div className="absolute inset-0 overflow-hidden">
        <motion.img
          src={imgSrc}
          onError={() => setImgSrc(FALLBACK_IMAGE)}
          alt={shake.name}
          className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 brightness-75 group-hover:brightness-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
      </div>

      <div className="absolute bottom-0 inset-x-0 p-8 transform transition-transform duration-500">
        <div className="flex justify-between items-end mb-4 gap-3">
          <div className="text-left">
            <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gold mb-2 block">
              {shake.category_name || 'Premium Blend'}
            </span>
            <h4 className="text-2xl font-serif text-white leading-tight italic">{shake.name}</h4>
          </div>
          <div className="bg-gold/10 backdrop-blur-md px-4 py-2 rounded-full border border-gold/30 shrink-0">
            <span className="text-gold font-bold">{formatCurrency(shake.price, 0)}</span>
          </div>
        </div>
        <p className="text-white/60 text-xs uppercase tracking-widest font-medium leading-relaxed opacity-0 group-hover:opacity-100 transition-opacity duration-500 line-clamp-2 text-left">
          {shake.description}
        </p>
      </div>

      <div className="absolute top-6 left-6 w-10 h-10 bg-black/40 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 opacity-0 group-hover:opacity-100 transition-all duration-500 rotate-45 group-hover:rotate-0">
        <ArrowRight size={20} className="text-gold" />
      </div>
    </motion.div>
  );
};

const LandingPage = ({ onAdminLogin, onFeedback }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [products, setProducts] = useState([]);
  const containerRef = useRef(null);

  const { scrollYProgress } = useScroll();
  const smoothY = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });
  const heroBgY = useTransform(smoothY, [0, 0.3], [0, 200]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const data = await apiRequest('/products?type=sellable&availableOnly=true', { auth: false });
        if (Array.isArray(data)) setProducts(data.slice(0, 8));
      } catch (error) {
        console.error('Error fetching products:', error);
      }
    };
    fetchProducts();
  }, []);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 100);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div ref={containerRef} className="bg-black text-white selection:bg-gold selection:text-black noise-bg">
      {/* 1. Navbar */}
      <nav
        className={`fixed top-0 inset-x-0 z-[100] transition-all duration-700 ${
          isScrolled ? 'py-4 glass-navbar' : 'py-10 bg-transparent'
        }`}
      >
        <div className="max-w-[1600px] mx-auto px-8 md:px-16 flex justify-between items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-4 cursor-pointer group"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <div className="w-12 h-12 bg-gold flex items-center justify-center font-black text-black text-xl rounded-2xl gold-glow group-hover:rotate-12 transition-transform duration-500">
              MR
            </div>
            <div className="flex flex-col">
              <span className="text-2xl font-serif font-black uppercase tracking-tighter italic leading-none">Shakers</span>
              <span className="text-[8px] font-black uppercase tracking-[0.6em] text-gold/60 mt-1">Liquid Gold</span>
            </div>
          </motion.div>

          <div className="flex items-center gap-12">
            <div className="hidden lg:flex items-center gap-12 text-[10px] font-black uppercase tracking-[0.4em]">
              <a href="#menu" className="hover:text-gold transition-colors">Selection</a>
              <a href="#experience" className="hover:text-gold transition-colors">The Craft</a>
              <a href="#location" className="hover:text-gold transition-colors">Lounge</a>
            </div>
            <button
              onClick={onAdminLogin}
              className="bg-white/5 hover:bg-gold hover:text-black border border-white/10 px-8 py-3 rounded-full text-[10px] font-black uppercase tracking-widest transition-all duration-500"
            >
              Manager Login
            </button>
          </div>
        </div>
      </nav>

      {/* 2. Hero Section */}
      <section className="relative h-screen flex items-center justify-center pt-20 overflow-hidden">
        <motion.div style={{ y: heroBgY }} className="absolute inset-0 z-0">
          <img
            src={products[4]?.image_url || products[0]?.image_url || FALLBACK_IMAGE}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_IMAGE;
            }}
            className="w-full h-full object-cover opacity-30 brightness-[0.2] scale-110"
            alt="Hero Backdrop"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black" />
        </motion.div>

        <div className="relative z-10 text-center px-6 max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1 }}
            className="mb-12 inline-flex items-center gap-4 bg-white/5 backdrop-blur-xl border border-white/10 px-6 py-2.5 rounded-full"
          >
            <div className="w-2 h-2 rounded-full bg-gold animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-[0.5em] text-gold">North's Master Baristas</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.2 }}
            className="text-[clamp(4rem,15vw,14rem)] font-serif font-black italic tracking-tighter leading-[0.85] uppercase mb-12"
          >
            Drink <br />
            <span className="text-gradient-gold not-italic">The Dream.</span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.5 }}
            className="flex flex-col items-center gap-12 pt-12"
          >
            <button
              onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}
              className="btn-gold group flex items-center gap-4"
            >
              Explore Selection <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform" />
            </button>
            <div className="flex items-center justify-center gap-8">
              <div className="h-px w-24 bg-white/20" />
              <div className="w-2 h-2 rounded-full bg-gold/40" />
              <div className="h-px w-24 bg-white/20" />
            </div>
          </motion.div>
        </div>

        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="absolute bottom-12 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3"
        >
          <span className="text-[8px] font-black uppercase tracking-[0.4em] opacity-40">Scroll</span>
          <div className="w-px h-16 bg-gradient-to-b from-gold to-transparent" />
        </motion.div>
      </section>

      {/* 3. The Selection Section */}
      <section id="menu" className="py-40 relative">
        <div className="max-w-[1600px] mx-auto px-8 md:px-16 flex flex-col items-center text-center">
          <div className="mb-32">
            <motion.span
              initial={{ opacity: 0, y: -20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-gold text-[10px] font-black uppercase tracking-[0.8em] mb-8 block"
            >
              Curated Symphony
            </motion.span>
            <motion.h2
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-[clamp(3.5rem,10vw,8rem)] font-serif font-black italic tracking-tighter leading-none uppercase mb-12"
            >
              Our Masterpieces
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="max-w-2xl mx-auto text-white/50 text-sm font-medium uppercase tracking-widest leading-loose"
            >
              Every glass holds a story of precision, premium ingredients, and a passion for the perfect texture.
            </motion.p>
          </div>

          <div className="selection-grid w-full">
            {products.map((shake, index) => (
              <MenuCard key={shake.id} shake={shake} index={index} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Experience Section (The Craft) */}
      <section id="experience" className="py-40 bg-white/5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1/2 h-full opacity-10 pointer-events-none">
          <Coffee size={800} className="text-gold -translate-y-1/4 translate-x-1/4" />
        </div>

        <div className="max-w-7xl mx-auto px-8 md:px-16 flex flex-col md:flex-row items-center gap-24">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            className="w-full md:w-1/2 aspect-square rounded-[60px] overflow-hidden relative"
          >
            <img
              src={products[1]?.image_url || FALLBACK_IMAGE}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
              className="w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-1000"
              alt="Process"
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className="w-24 h-24 bg-gold rounded-full flex items-center justify-center pl-2 group"
              >
                <Play size={32} className="text-black group-hover:fill-current" />
              </motion.button>
            </div>
          </motion.div>

          <div className="w-full md:w-1/2 space-y-12">
            <h3 className="text-5xl md:text-7xl font-serif italic font-black uppercase tracking-tighter leading-tight">
              The Art of <br /> <span className="text-gold not-italic">The Shake.</span>
            </h3>
            <p className="text-white/60 text-lg leading-relaxed font-light">
              We don't just blend; we orchestrate. Using only A-grade dairy and hand-picked ingredients, Mr. Shakers has redefined downtown's liquid landscape since inception.
            </p>
            <div className="grid grid-cols-1 gap-12 pt-8">
              <div>
                <p className="text-5xl font-serif text-gold mb-2 italic">
                  <Counter value={products.length || 12} />
                </p>
                <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Signature Creations</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. VIP Access Room */}
      <section className="min-h-screen flex items-center justify-center py-40 px-8 relative overflow-hidden">
        <div className="max-w-7xl mx-auto relative z-10 w-full">
          <div className="bg-black border border-white/5 rounded-[80px] p-12 md:p-32 text-center relative overflow-hidden flex flex-col items-center">
            <div className="absolute inset-0 bg-gradient-to-br from-gold/10 via-transparent to-transparent opacity-50" />
            <MessageSquareHeart size={80} className="mb-12 text-gold gold-glow relative z-10" />
            <h2 className="text-6xl md:text-[120px] font-serif italic font-black uppercase tracking-tighter mb-12 leading-none relative z-10">
              VIP Access
            </h2>
            <p className="max-w-xl text-white/50 text-[11px] font-black uppercase tracking-[0.5em] mb-20 leading-relaxed relative z-10">
              Join our digital guestbook to unlock secret menu creations and priority lounge access.
            </p>
            <button onClick={onFeedback} className="btn-gold px-16 py-6 text-sm relative z-10">
              Enter The Club
            </button>
          </div>
        </div>
      </section>

      {/* 6. Footer */}
      <footer id="location" className="bg-black pt-40 pb-20 px-8 border-t border-white/5">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex flex-col items-center space-y-20 mb-32">
            <div className="space-y-8 flex flex-col items-center">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gold rounded-2xl flex items-center justify-center font-black text-black">MS</div>
                <span className="text-3xl font-serif font-black uppercase tracking-tighter italic text-white leading-none">
                  Mr. Shakers Bar
                </span>
              </div>
              <p className="text-white/50 text-base max-w-sm leading-relaxed">
                North's premier liquid sanctuary. Crafted with uncompromising standards for those who seek the extraordinary.
              </p>
              <div className="flex gap-8 pt-4">
                <motion.a whileHover={{ y: -5, color: '#c5a059' }} href="#location" className="text-white/40 transition-colors">
                  <Instagram size={24} />
                </motion.a>
                <motion.a whileHover={{ y: -5, color: '#c5a059' }} href="#experience" className="text-white/40 transition-colors">
                  <Play size={24} />
                </motion.a>
              </div>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-center gap-12 pt-12 border-t border-white/5 opacity-40">
            <span className="text-[8px] font-black uppercase tracking-[0.6em]">Premium Liquid Experience</span>
            <div className="flex gap-12 text-[8px] font-black uppercase tracking-[0.4em]">
              <a href="#location" className="hover:text-gold transition-colors">Privacy</a>
              <a href="#location" className="hover:text-gold transition-colors">Terms</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Action Button */}
      <motion.button
        whileHover={{ scale: 1.1, rotate: 5 }}
        whileTap={{ scale: 0.9 }}
        onClick={onFeedback}
        className="fixed bottom-12 right-12 z-[110] w-20 h-20 bg-gold-vibrant text-black rounded-3xl flex items-center justify-center shadow-[0_20px_50px_rgba(238,193,112,0.5)] gold-glow"
        aria-label="Leave Feedback"
      >
        <MessageSquareHeart size={32} />
      </motion.button>
    </div>
  );
};

export default LandingPage;
