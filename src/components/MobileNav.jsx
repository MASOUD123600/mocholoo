import { NavLink } from "react-router-dom";
import { Home, LayoutGrid, Phone, ShoppingBag, User } from "lucide-react";
import { useApp } from "../store/AppContext";
import { telLink, toFa } from "../lib/utils";

export default function MobileNav() {
  const { cartCount, setCartOpen, user, isAdmin, settings: S } = useApp();
  // میزبان رایگان یک برچسب ثابت گوشه پایین راست می‌گذارد؛ برچسب دست نمی‌خورد، فقط دکمه‌ها کنار آن چیده می‌شوند
  const badge = typeof document !== "undefined" && !!document.querySelector('script[src*="/.netlify/scripts/hud"]');
  return (
    <nav className={`mobile-nav ${badge ? "with-badge" : ""}`} aria-label="منوی پایین">
      <NavLink to="/" end className="nav-home"><Home size={21} /><span>خانه</span></NavLink>
      <NavLink to="/shop"><LayoutGrid size={21} /><span>فروشگاه</span></NavLink>
      <a className="nav-call" href={telLink(S.phone)}><Phone size={21} /><span>تماس</span></a>
      <button onClick={() => setCartOpen(true)}>
        <ShoppingBag size={21} />
        {cartCount > 0 && <i className="dot-badge">{toFa(cartCount)}</i>}
        <span>سبد</span>
      </button>
      <NavLink to={isAdmin ? "/admin" : user ? "/account" : "/login"} className="nav-user"><User size={21} /><span>{isAdmin ? "مدیریت" : "حساب"}</span></NavLink>
    </nav>
  );
}
