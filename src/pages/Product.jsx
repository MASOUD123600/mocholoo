import { useState } from "react";
import { auth } from "../firebase";
import INFO from "../data/productInfo.json";
import { productDetails, reviewStats } from "../lib/productInfo";
import { FaqList } from "./SeoPages";
import { faqJsonLd } from "../lib/seoLd";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Heart, Minus, Phone, Plus, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { useApp } from "../store/AppContext";
import { Empty, Img, Seo, useImageSrc } from "../components/ui";
import ProductCard from "../components/ProductCard";
import { SITE_URL, categoryUrl } from "../config";
import LANDING from "../data/landing.json";
import { brandOf, brandPath, petCatPath } from "../lib/landing";
import { breadcrumbJsonLd, productJsonLd } from "../lib/seoLd";
import { fmt, telLink, toFa, waLink } from "../lib/utils";
import { productGuide, productTitle } from "../lib/productGuide";
import CONTENT from "../data/contentIndex.json";

function Gallery({ images, name }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(null);
  const current = images[i];
  return (
    <div className="gallery">
      <div
        className="gallery-main"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
        }}
        onMouseLeave={() => setZoom(null)}
      >
        <AnimatePresence mode="wait">
          <motion.div key={current} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="gallery-frame">
            <Img src={current} alt={name} style={zoom ? { transformOrigin: zoom, transform: "scale(1.8)" } : undefined} />
          </motion.div>
        </AnimatePresence>
      </div>
      {images.length > 1 && (
        <div className="thumbs">
          {images.map((src, k) => (
            <button key={src} className={k === i ? "on" : ""} onClick={() => setI(k)} aria-label={`تصویر ${k + 1}`}>
              <Img src={src} small alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// فرم نظر: فقط خریداران واقعی (سرور بررسی می‌کند) و بعد از تأیید مدیر نمایش داده می‌شود
function ReviewForm({ p }) {
  const { user } = useApp();
  const [f, setF] = useState({ rating: 5, text: "", name: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (!user) return <p className="muted small">برای ثبت نظر <Link to={`/login?next=/p/${p.slug || p.id}`}>وارد حساب کاربری</Link> شوید؛ فقط خریداران این محصول می‌توانند نظر بدهند.</p>;
  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg("");
    try {
      const token = await auth.currentUser.getIdToken();
      const r = await fetch("/.netlify/functions/review", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ productId: p.id, ...f }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "ثبت نظر ناموفق بود");
      setMsg("ممنون! نظر شما ثبت شد و پس از تأیید نمایش داده می‌شود."); setF({ rating: 5, text: "", name: "" });
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  };
  return (
    <form className="form" onSubmit={send}>
      <div className="row">
        <label className="field"><span>نام نمایشی</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="مثلاً: سارا، صاحب گربه پرشین" /></label>
        <label className="field"><span>امتیاز</span><select value={f.rating} onChange={(e) => setF({ ...f, rating: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({toFa(n)})</option>)}</select></label>
      </div>
      <label className="field"><span>نظر شما درباره این محصول</span><textarea rows="3" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} required minLength={10} /></label>
      <button className="btn btn-p" disabled={busy}>{busy ? "..." : "ثبت نظر"}</button>
      {msg && <p className="small">{msg}</p>}
    </form>
  );
}

function ProductDetails({ p, products }) {
  const d = productDetails(p, INFO, products);
  const rs = reviewStats(p);
  const petWord = p.pet === "سگ" ? "سگی" : p.pet === "گربه" ? "گربه‌ای" : "حیوانی";
  return (
    <section className="section pinfo">
      <div className="sec-head"><h2>معرفی کامل <span>{p.name}</span></h2></div>
      <div className="card">
        <h3>برای چه {petWord} مناسب است؟</h3>
        <p><b>{d.forWhom}</b></p>
        <p>{d.why}</p>
      </div>
      <div className="pinfo-grid">
        {(d.info.analysis || d.info.facts || d.info.nutrients || d.info.ingredients) && (
          <div className="card">
            <h3>ترکیبات و آنالیز</h3>
            {(d.info.analysis || d.info.facts) && <table><tbody>{[...(d.info.analysis || []), ...(d.info.facts || [])].map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>}
            {d.info.ingredients && <p className="small"><b>مواد تشکیل‌دهنده:</b> {d.info.ingredients}</p>}
            {d.info.nutrients && <p className="small"><b>ویتامین‌ها و مواد معدنی:</b> {d.info.nutrients}</p>}
            <p className="muted small">اعداد طبق مشخصات سازنده است؛ مقدار دقیق روی بسته درج شده.</p>
          </div>
        )}
        {d.info.benefits?.length > 0 && (
          <div className="card"><h3>مزایا و ویژگی‌ها</h3><ul>{d.info.benefits.map((b) => <li key={b}>{b}</li>)}</ul></div>
        )}
        {(d.info.usage || d.info.feeding || d.info.storage) && (
          <div className="card">
            <h3>روش و مقدار مصرف</h3>
            {d.info.feeding && <table><tbody><tr><td><b>وزن حیوان</b></td><td><b>مقدار روزانه</b></td></tr>{d.info.feeding.map(([w, g]) => <tr key={w}><td>{w}</td><td>{g}</td></tr>)}</tbody></table>}
            {d.info.usage && <ul>{d.info.usage.map((u) => <li key={u}>{u}</li>)}</ul>}
            {d.info.storage && <p className="small"><b>نگهداری:</b> {d.info.storage}</p>}
          </div>
        )}
      </div>
      {d.showCompare && (
        <div className="card">
          <h3>تفاوت با محصولات مشابه</h3>
          <div className="scroll"><table><tbody>
            <tr><td><b>محصول</b></td><td><b>مناسب برای</b></td><td><b>پروتئین</b></td><td><b>هر کیلو</b></td></tr>
            {d.compare.map((c) => <tr key={c.id}><td>{c.self ? <b>{c.name}</b> : <Link to={`/p/${c.slug}/`}>{c.name}</Link>}</td><td className="small">{c.for || "—"}</td><td>{c.protein || "—"}</td><td>{c.perKg ? fmt(c.perKg) : "—"}</td></tr>)}
          </tbody></table></div>
        </div>
      )}
      <FaqList items={d.faq} title={`سؤالات متداول ${p.name}`} />
      <div className="card reviews">
        <h3>نظرات خریداران {rs && <span className="stars">{"★".repeat(Math.round(rs.avg))}</span>} {rs && <small className="muted">({toFa(rs.avg)} از ۵، {toFa(rs.count)} نظر)</small>}</h3>
        {rs ? rs.list.map((r, k) => <div className="rv" key={k}><b>{r.name || "خریدار موچولو"}</b> <span className="stars">{"★".repeat(r.rating)}</span><p>{r.text}</p></div>) : <p className="muted">هنوز نظری ثبت نشده است. اگر این محصول را از موچولو خریده‌اید، اولین نظر را شما بنویسید.</p>}
        <ReviewForm p={p} />
      </div>
    </section>
  );
}

export default function Product() {
  const { slug } = useParams();
  const { products, visibleProducts, addToCart, wishlist, toggleWish, settings: S, productsLoading } = useApp();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const p = products.find((x) => x.slug === slug || x.id === slug);
  const firstImg = useImageSrc(p?.images?.[0] || p?.imageUrl);

  if (!p || p.active === false)
    return productsLoading ? (
      <div className="center-load"><span className="spinner" /></div>
    ) : (
      <div className="container section">
        <Seo title="محصول پیدا نشد" noindex />
        <Empty icon="🙀" title="این محصول پیدا نشد"><Link className="btn btn-p" to="/shop">رفتن به فروشگاه</Link></Empty>
      </div>
    );

  const images = (p.images?.length ? p.images : [p.imageUrl]).filter(Boolean);
  const priced = Number(p.price) > 0;
  const out = priced && Number(p.stock) < 1;
  const off = priced && Number(p.comparePrice) > Number(p.price) ? Math.round((1 - p.price / p.comparePrice) * 100) : 0;
  const related = visibleProducts.filter((x) => x.id !== p.id && (x.category === p.category || x.pet === p.pet)).slice(0, 4);
  const guide = productGuide(p);
  const guideLinks = guide.slugs.map((s) => CONTENT.articles.find((a) => a.slug === s)).filter(Boolean);
  const url = `/p/${p.slug || p.id}`;
  const absImg = firstImg?.startsWith("/") ? SITE_URL + firstImg : undefined;

  const jsonLd = [
    productJsonLd(p, absImg),
    breadcrumbJsonLd([["خانه", "/"], ["فروشگاه", "/shop"], [p.category, categoryUrl(p.category)], [p.name, `${url}/`]]),
    faqJsonLd(productDetails(p, INFO, products).faq),
  ];

  const add = () => {
    addToCart(p, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div className="container section">
      <Seo title={productTitle(p)} description={`خرید ${p.name} اصل از پت شاپ موچولو. ${p.desc}`.slice(0, 160)} path={`${url}/`} image={absImg} jsonLd={jsonLd} />
      <nav className="crumbs">
        <Link to="/">خانه</Link> / <Link to="/shop">فروشگاه</Link> / <Link to={categoryUrl(p.category)}>{p.category}</Link> / <span>{p.name}</span>
      </nav>
      <div className="product">
        <Gallery images={images} name={p.name} />
        <motion.div className="product-info" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
          <div className="pcard-meta">
            {brandOf(p, LANDING.brands) ? <Link to={brandPath(brandOf(p, LANDING.brands))}>{p.brand}</Link> : p.brand}
            {p.brand && " • "}<Link to={categoryUrl(p.category)}>{p.category}</Link>
            {(() => {
              const pc = LANDING.petCategories.find((x) => p.category && categoryUrl(p.category) === `/category/${x.cat}/` && ({ cat: "گربه", dog: "سگ" })[x.pet] === p.pet);
              return pc ? <> • <Link to={petCatPath(pc)}>{pc.h1}</Link></> : p.pet ? ` • ${p.pet}` : null;
            })()}
          </div>
          <h1>{p.name}</h1>
          {p.badge && <span className="tag">{p.badge}</span>}
          <p className="lead">{p.desc}</p>
          {p.features?.length > 0 && (
            <ul className="features">
              {p.features.map((f, k) => (
                <motion.li key={f} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + k * 0.06 }}><Check size={16} /> {f}</motion.li>
              ))}
            </ul>
          )}
          <div className="buy-box">
            {priced ? (
              <>
                <div className="buy-price">
                  {off > 0 && <><del>{fmt(p.comparePrice)}</del><span className="tag tag-hot">٪{toFa(off)}</span></>}
                  <b>{fmt(p.price)}</b>
                </div>
                <div className={`stock ${out ? "out" : Number(p.stock) <= 3 ? "low" : ""}`}>
                  {out ? "ناموجود" : Number(p.stock) <= 3 ? `فقط ${toFa(p.stock)} عدد باقی مانده!` : "موجود در انبار"}
                </div>
                {!out && (
                  <div className="buy-row">
                    <div className="qty">
                      <button onClick={() => setQty((q) => Math.min(q + 1, Number(p.stock) || 99))} aria-label="افزایش"><Plus size={16} /></button>
                      <span>{toFa(qty)}</span>
                      <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="کاهش"><Minus size={16} /></button>
                    </div>
                    <motion.button className={`btn btn-p btn-lg grow ${added ? "is-added" : ""}`} onClick={add} whileTap={{ scale: 0.96 }}>
                      {added ? <><Check size={18} /> به سبد اضافه شد</> : <><ShoppingBag size={18} /> افزودن به سبد خرید</>}
                    </motion.button>
                  </div>
                )}
                <a className="phone-order" href={telLink(S.phone)}><Phone size={15} /> سؤال دارید یا می‌خواهید تلفنی سفارش بدهید؟ {toFa(S.phone)}</a>
              </>
            ) : (
              <>
                {Number(p.stock) > 0 && <div className="stock">موجود است</div>}
                <div className="price-soon big">قیمت این محصول روزانه تغییر می‌کند؛ برای قیمت امروز و سفارش زنگ بزنید.</div>
                <div className="buy-row">
                  <a className="btn btn-p btn-lg grow" href={telLink(S.phone)}><Phone size={17} /> تماس: {toFa(S.phone)}</a>
                  <a className="btn btn-ghost" href={waLink(S.phone, `سلام، قیمت «${p.name}» رو می‌خواستم`)} target="_blank" rel="noopener noreferrer">واتساپ</a>
                </div>
              </>
            )}
            <button className={`btn btn-ghost btn-block ${wishlist.includes(p.id) ? "wished" : ""}`} onClick={() => toggleWish(p.id)}>
              <Heart size={17} fill={wishlist.includes(p.id) ? "currentColor" : "none"} /> {wishlist.includes(p.id) ? "در علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
            </button>
          </div>
          <div className="assure">
            <div><Truck size={20} /> ارسال سریع در تهران و کرج؛ رایگان برای خرید بالای ۱۰ میلیون</div>
            <div><ShieldCheck size={20} /> ضمانت اصالت و تاریخ مصرف</div>
          </div>
        </motion.div>
      </div>

      <div className="buy-bar only-mobile">
        {priced ? (
          <>
            <a className="buy-bar-call" href={telLink(S.phone)} aria-label="تماس برای مشاوره و سفارش تلفنی"><Phone size={20} /></a>
            <b>{fmt(p.price)}</b>
            {out ? <span className="stock out">ناموجود</span> : <button className="btn btn-p" onClick={add}>{added ? "اضافه شد ✓" : "افزودن به سبد"}</button>}
          </>
        ) : (
          <a className="btn btn-p btn-block" href={telLink(S.phone)}><Phone size={18} /> تماس برای قیمت امروز</a>
        )}
      </div>

      <ProductDetails p={p} products={products} />

      {(guide.tips.length > 0 || guide.perKg > 0) && (
        <section className="section">
          <div className="sec-head"><h2>راهنمای <span>خرید و استفاده</span></h2></div>
          <div className="card soft product-guide">
            {guide.perKg > 0 && <p><b>قیمت هر کیلو:</b> حدود {fmt(guide.perKg)}</p>}
            {guide.tips.length > 0 && <ul>{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
            {guideLinks.length > 0 && (
              <>
                <h3>مطالب مفید پیش از خرید</h3>
                <ul>{guideLinks.map((a) => <li key={a.slug}><Link to={`/blog/${a.slug}/`}>{a.title}</Link></li>)}</ul>
              </>
            )}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="section">
          <div className="sec-head"><h2>محصولات <span>مرتبط</span></h2></div>
          <div className="grid">{related.map((r, i) => <ProductCard key={r.id} product={r} index={i} />)}</div>
        </section>
      )}
    </div>
  );
}
