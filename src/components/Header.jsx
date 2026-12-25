import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Menu, Phone, Search, ShoppingBag, User, X } from "lucide-react";
import { useApp } from "../store/AppContext";
import { Logo } from "./ui";
import { CATEGORIES, categoryUrl } from "../config";
import { telLink, toFa } from "../lib/utils";

export default function Header() {
  const { settings: S, cartCount, setCartOpen, user, isAdmin, wishlist } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");
  const nav = useNavigate();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const search = (e) => {
    e.preventDefault();
    nav(`/shop/${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
    setMenu(false);
  };

  return (
    <>
      {S.announcement && (
        <div className="announce">
          <div className="announce-track">
            {[0, 1].map((k) => (
              <span key={k}>
                {S.announcement} &nbsp;•&nbsp; ☎ <a href={telLink(S.phone)}>{toFa(S.phone)}</a> &nbsp;•&nbsp; {S.workHours} &nbsp;•&nbsp;
              </span>
            ))}
          </div>
        </div>
      )}
      <header className={`header ${scrolled ? "is-scrolled" : ""}`}>
        <div className="container header-in">
          <button className="icon-btn only-mobile" onClick={() => setMenu(true)} aria-label="منو">
            <Menu size={22} />
          </button>
          <Link to="/" aria-label="صفحه اصلی">
            <Logo />
          </Link>
          <nav className="main-nav only-desktop">
            <NavLink to="/" end>خانه</NavLink>
            <NavLink to="/shop/">فروشگاه</NavLink>
            <div className="nav-drop">
              <span>دسته‌بندی‌ها ▾</span>
              <div className="nav-drop-menu">
                <Link to="/category/dry-food/cat/"><span>🐱</span> غذای خشک گربه</Link>
                <Link to="/category/dry-food/dog/"><span>🐶</span> غذای خشک سگ</Link>
                {CATEGORIES.map((c) => (
                  <Link key={c.name} to={categoryUrl(c.name)}>
                    <span>{c.icon}</span> {c.name}
                  </Link>
                ))}
              </div>
            </div>
            <NavLink to="/branches/">شعبه‌ها</NavLink>
            <NavLink to="/guide/dog/">سگ</NavLink>
            <NavLink to="/guide/cat/">گربه</NavLink>
            <NavLink to="/blog/">مجله</NavLink>
          </nav>
          <form className="search only-desktop" onSubmit={search} role="search">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجوی غذا، تشویقی، برند..." aria-label="جستجو" />
          </form>
          <div className="header-actions">
            <a className="call-pill" href={telLink(S.phone)} aria-label={`تماس با ${toFa(S.phone)}`}>
              <Phone size={17} /> <span className="only-mobile">تماس</span><span className="only-desktop" dir="ltr">{toFa(S.phone)}</span>
            </a>
            <Link className="icon-btn only-desktop" to="/account/wishlist" aria-label="علاقه‌مندی‌ها">
              <Heart size={20} />
              {wishlist.length > 0 && <span className="dot-badge">{toFa(wishlist.length)}</span>}
            </Link>
            <Link className="icon-btn" to={isAdmin ? "/admin" : user ? "/account" : "/login"} aria-label="حساب کاربری">
              <User size={20} />
            </Link>
            <motion.button
              className="icon-btn cart-btn"
              onClick={() => setCartOpen(true)}
              aria-label="سبد خرید"
              key={cartCount}
              animate={{ scale: [1, 1.25, 1] }}
              transition={{ duration: 0.35 }}
            >
              <ShoppingBag size={21} />
              {cartCount > 0 && <span className="dot-badge">{toFa(cartCount)}</span>}
            </motion.button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menu && (
          <>
            <motion.div className="drawer-bg" onClick={() => setMenu(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside
              className="drawer drawer-right"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
            >
              <div className="drawer-head">
                <Logo />
                <button className="icon-btn" onClick={() => setMenu(false)} aria-label="بستن"><X /></button>
              </div>
              <form className="search" onSubmit={search}>
                <Search size={18} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو..." />
              </form>
              <nav className="mobile-menu" onClick={() => setMenu(false)}>
                <Link to="/">🏠 خانه</Link>
                <Link to="/shop/">🛍️ همه محصولات</Link>
                <Link to="/category/dry-food/cat/">🐱 غذای خشک گربه</Link>
                <Link to="/category/dry-food/dog/">🐶 غذای خشک سگ</Link>
                {CATEGORIES.map((c) => (
                  <Link key={c.name} to={categoryUrl(c.name)}>{c.icon} {c.name}</Link>
                ))}
                <Link to="/branches/">📍 شعبه‌ها</Link>
                <Link to="/brands/">🏷️ برندها</Link>
                <Link to="/guide/dog/">🐶 راهنمای نگهداری سگ</Link>
                <Link to="/guide/cat/">🐱 راهنمای نگهداری گربه</Link>
                <Link to="/guide/bird/">🦜 راهنمای پرندگان</Link>
                <Link to="/guide/small-pets/">🐹 همستر، خرگوش و ...</Link>
                <Link to="/blog/">📖 مجله موچولو</Link>
                <Link to="/about">💚 درباره ما</Link>
                <a href={telLink(S.phone)}>📞 تماس: {toFa(S.phone)}</a>
                <Link to="/contact">📍 راه‌های تماس و نشانی</Link>
                <Link to="/faq">❓ سؤالات متداول</Link>
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
