// بعد از vite build: برای همه صفحه‌های عمومی یک HTML کامل (عنوان، توضیحات، canonical، OG، JSON-LD و متن اصلی) می‌سازد
// تا گوگل و دستیارهای هوش مصنوعی بدون اجرای جاوااسکریپت هم کل محتوا را ببینند. React بعد از بارگذاری همین محتوا را نمایش می‌دهد.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BRAND, BRANCHES, CATEGORIES, SITE_URL } from "../src/config.js";
import { SEED_PRODUCTS } from "../src/data/seedProducts.js";
import { productGuide, productTitle } from "../src/lib/productGuide.js";
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd, fullTitle, productJsonLd, storeJsonLd } from "../src/lib/seoLd.js";
import { CLUSTERS, TOPICS, blocks, inline } from "../src/lib/richText.js";
import { productDetails, reviewStats } from "../src/lib/productInfo.js";
import { PET_SLUGS, brandOf, brandPath, brandProducts, foodFirst, itemListLd, petCatPath, petCatProducts, priceRange } from "../src/lib/landing.js";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const SEO = JSON.parse(await readFile(new URL("../src/data/seo.json", import.meta.url), "utf8"));
const INFO = JSON.parse(await readFile(new URL("../src/data/productInfo.json", import.meta.url), "utf8"));
const LANDING = JSON.parse(await readFile(new URL("../src/data/landing.json", import.meta.url), "utf8"));
const FIREBASE = JSON.parse(await readFile(new URL("../src/firebase.config.json", import.meta.url), "utf8"));
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const paras = (t) => String(t || "").split(/\n+/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("");
const faqHtml = (items = []) => (items.length ? `<h2>سؤالات متداول</h2>${items.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")}` : "");
// متن مقاله‌ها (فهرست، مراحل، لینک داخلی) — همان قالب صفحه React
const line = (t) => inline(t).map((x) => (x.href ? `<a href="${esc(x.href)}">${esc(x.text)}</a>` : x.bold ? `<strong>${esc(x.text)}</strong>` : esc(x.text))).join("");
const rich = (t) =>
  blocks(t)
    .map((b) => (b.type === "p" ? `<p>${line(b.text)}</p>` : `<${b.type}>${b.items.map((i) => `<li>${line(i)}</li>`).join("")}</${b.type}>`))
    .join("");
const readDir = async (sub) => {
  const d = new URL(`../public/content/${sub}/`, import.meta.url);
  const files = (await readdir(d)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(new URL(f, d), "utf8"))));
};
const ARTICLES = await readDir("articles");
const INDEX = JSON.parse(await readFile(new URL("../src/data/contentIndex.json", import.meta.url), "utf8"));
const GUIDES = await readDir("guides");
const articleLinks = (list) => `<ul>${list.map((a) => `<li><a href="/blog/${a.slug}/">${esc(a.title)}</a> — ${esc(a.description)}</li>`).join("")}</ul>`;
const guideLinks = `<ul>${GUIDES.map((g) => `<li><a href="/guide/${g.topic}/">${esc(g.h1)}</a></li>`).join("")}</ul>`;
const sectionImage = (image) => {
  if (!(
    image && typeof image.src === "string" && /^\/products\/[A-Za-z0-9][A-Za-z0-9_-]*\.webp$/.test(image.src) &&
    typeof image.alt === "string" && image.alt.trim() &&
    Number.isInteger(image.width) && image.width > 0 && Number.isInteger(image.height) && image.height > 0
  )) return "";
  return `<img src="${esc(image.src)}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy" decoding="async" style="max-width:100%;height:auto" />`;
};
const contentBody = (x) => `${x.summary ? `<p><strong>پاسخ کوتاه:</strong> ${line(x.summary)}</p>` : ""}${(x.sections || []).map((s) => `<h2>${esc(s.h2)}</h2>${rich(s.body)}${sectionImage(s.image)}`).join("")}`;
const imageOf = (a) => (a.sections || []).map((s) => s.image?.src).find(Boolean);
const crumbs = (trail) => `<nav>${trail.map(([n, p]) => `<a href="${p}">${esc(n)}</a>`).join(" / ")}</nav>`;

function fromFirestore(v) {
  if (!v) return undefined;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromFirestore);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromFirestore(x)]));
  return undefined;
}
async function loadProducts() {
  try {
    const out = [];
    let token = "";
    do {
      const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/products?pageSize=300&key=${FIREBASE.apiKey}${token ? `&pageToken=${token}` : ""}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      for (const d of j.documents || []) out.push({ id: d.name.split("/").pop(), ...fromFirestore({ mapValue: { fields: d.fields } }) });
      token = j.nextPageToken || "";
    } while (token);
    if (out.length) return out;
    throw new Error("empty");
  } catch (e) {
    console.log(`prerender: محصولات از Firestore خوانده نشد (${e.message}) — استفاده از محصولات اولیه`);
    return SEED_PRODUCTS;
  }
}

const template = await readFile(join(DIST, "index.html"), "utf8");
// قالب خالی برای مسیرهای خصوصی SPA (پنل، سبد، حساب) — netlify.toml به این فایل redirect می‌کند
await writeFile(join(DIST, "app.html"), template.replace("<head>", '<head>\n    <meta name="robots" content="noindex" />'));

function page({ title, description, path, image, jsonLd = [], body, ogType }) {
  const full = fullTitle(title, SEO.home.title);
  const url = SITE_URL + path;
  let html = template
    .replace(/<title[^>]*>[\s\S]*?<\/title>/, `<title data-static>${esc(full)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" data-static content="${esc(description)}" />`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" data-static href="${url}" />`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" data-static content="${esc(full)}" />`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" data-static content="${esc(description)}" />`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" data-static content="${url}" />`);
  if (ogType) html = html.replace(/<meta property="og:type"[^>]*>/, `<meta property="og:type" data-static content="${ogType}" />`);
  if (image) html = html.replace(/<meta property="og:image"[^>]*>/, `<meta property="og:image" data-static content="${image.startsWith("http") ? image : SITE_URL + image}" />`);
  const ld = [].concat(jsonLd).filter(Boolean).map((j) => `<script type="application/ld+json" data-static>${JSON.stringify(j)}</script>`).join("\n    ");
  if (ld) html = html.replace("</head>", `    ${ld}\n  </head>`);
  const nav = `<header><a href="/">${esc(BRAND.siteName)}</a> · <a href="/shop/">فروشگاه</a> · <a href="/branches/">شعبه‌ها</a> · <a href="/guide/dog/">سگ</a> · <a href="/guide/cat/">گربه</a> · <a href="/guide/bird/">پرندگان</a> · <a href="/blog/">مجله</a> · <a href="tel:09191001947">تماس: ۰۹۱۹۱۰۰۱۹۴۷</a></header>`;
  return html.replace('<div id="root"></div>', `<div id="root"><div class="prerender" style="max-width:960px;margin:24px auto;padding:16px;font-family:Tahoma,sans-serif;line-height:1.9">${nav}<main>${body}</main></div></div>`);
}

const urls = [];
async function emit(path, opts, extra = {}) {
  const dir = join(DIST, ...path.split("/").filter(Boolean));
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), page({ ...opts, path }));
  urls.push({ path, ...extra });
}

const products = (await loadProducts()).filter((p) => p.active !== false);
const pUrl = (p) => `/p/${p.slug || p.id}/`;
const productList = (list) =>
  `<ul>${list.map((p) => `<li><a href="${pUrl(p)}">${esc(p.name)}</a>${Number(p.price) > 0 ? ` — ${Number(p.price).toLocaleString("fa-IR")} تومان` : ""}</li>`).join("")}</ul>`;
const catSlug = (name) => CATEGORIES.find((c) => c.name === name)?.slug;
const neshanLink = (b) => (b.neshan ? ` — <a href="${b.neshan}" target="_blank" rel="noopener">مسیریابی شعبه ${esc(b.name)} در نشان</a>` : "");
const fa = (n) => Number(n).toLocaleString("fa-IR");
const priceLine = (list, label) => {
  const r = priceRange(list);
  return r ? `<p>${esc(label)}: ${fa(list.length)} محصول، قیمت از ${fa(r.min)}${r.max > r.min ? ` تا ${fa(r.max)}` : ""} تومان.</p>` : "";
};
const petCatLinks = (list) => `<ul>${list.map((x) => `<li><a href="${petCatPath(x)}">${esc(x.h1)}</a></li>`).join("")}</ul>`;
const brandLinks = (list) => `<ul>${list.map((b) => `<li><a href="${brandPath(b)}">${esc(b.name)} (${esc(b.latin)})</a></li>`).join("")}</ul>`;
const branchList = `<ul>${BRANCHES.map((b) => `<li><a href="/branch/${b.slug}/">پت شاپ موچولو شعبه ${b.num} (${esc(b.name)})</a> — ${esc(b.address)}${neshanLink(b)}</li>`).join("")}</ul>`;

// صفحه اصلی
await emit(
  "/",
  {
    title: SEO.home.title,
    description: SEO.home.description,
    image: "/brand/europet-banner.webp",
    jsonLd: [storeJsonLd(), faqJsonLd(SEO.home.faq)],
    body: `<h1>${esc(SEO.home.h1)}</h1>${paras(SEO.home.intro)}
<h2>دسته‌بندی محصولات</h2><ul>${CATEGORIES.map((c) => `<li><a href="/category/${c.slug}/">${esc(c.name)}</a></li>`).join("")}</ul>
<h2>برای گربه و سگ</h2><ul><li><a href="/pet/cat/">خرید غذای گربه و لوازم گربه</a></li><li><a href="/pet/dog/">خرید غذای سگ و لوازم سگ</a></li></ul>${petCatLinks(LANDING.petCategories)}
<h2>برندها</h2>${brandLinks(LANDING.brands)}
<h2>شعبه‌های ${esc(BRAND.name)}</h2>${branchList}
<h2>محصولات</h2>${productList(products)}
<h2>راهنمای نگهداری حیوانات خانگی</h2>${guideLinks}
<h2>مجله ${esc(BRAND.name)}</h2>${articleLinks(ARTICLES.slice(0, 30))}
${faqHtml(SEO.home.faq)}<p>اینستاگرام: <a href="https://www.instagram.com/${BRAND.instagram}/">@${BRAND.instagram}</a></p>`,
  },
  { priority: "1.0", changefreq: "daily" },
);

// فروشگاه
await emit(
  "/shop/",
  {
    title: SEO.shop.title,
    description: SEO.shop.description,
    jsonLd: breadcrumbJsonLd([["خانه", "/"], ["فروشگاه", "/shop/"]]),
    body: `<h1>${esc(SEO.shop.h1)}</h1>${paras(SEO.shop.intro)}<p><a href="/pet/cat/">خرید غذای گربه و لوازم گربه</a> — <a href="/pet/dog/">خرید غذای سگ و لوازم سگ</a></p>${productList(products)}`,
  },
  { priority: "0.8", changefreq: "daily" },
);

// دسته‌بندی‌ها
for (const c of SEO.categories) {
  const path = `/category/${c.slug}/`;
  const trail = [["خانه", "/"], ["فروشگاه", "/shop/"], [c.name, path]];
  const related = ARTICLES.filter((a) => a.relatedCategory === c.slug);
  await emit(
    path,
    {
      title: c.title,
      description: c.description,
      jsonLd: [breadcrumbJsonLd(trail), faqJsonLd(c.faq)],
      body: `${crumbs(trail)}<h1>${esc(c.h1)}</h1>${c.lead ? `<p>${esc(c.lead)}</p>` : ""}${petCatLinks(LANDING.petCategories.filter((x) => x.cat === c.slug))}${productList(products.filter((p) => p.category === c.name))}${paras(c.intro)}${
        related.length ? `<h2>راهنمای خرید</h2><ul>${related.map((a) => `<li><a href="/blog/${a.slug}/">${esc(a.title)}</a></li>`).join("")}</ul>` : ""
      }${faqHtml(c.faq)}`,
    },
    { priority: "0.9", changefreq: "weekly" },
  );
}

// گربه و سگ
for (const pet of SEO.pets) {
  const path = `/pet/${pet.slug}/`;
  const trail = [["خانه", "/"], [pet.h1, path]];
  await emit(
    path,
    {
      title: pet.title,
      description: pet.description,
      jsonLd: [breadcrumbJsonLd(trail), faqJsonLd(pet.faq)],
      body: `${crumbs(trail)}<h1>${esc(pet.h1)}</h1>${pet.lead ? `<p>${esc(pet.lead)}</p>` : ""}${petCatLinks(LANDING.petCategories.filter((x) => x.pet === pet.slug))}${productList(foodFirst(products.filter((p) => p.pet === pet.pet || p.pet === "سگ و گربه")))}${paras(pet.intro)}<p><a href="/guide/${pet.slug}/">راهنمای کامل نگهداری ${esc(pet.pet)}</a></p>${faqHtml(pet.faq)}${articleLinks(ARTICLES.filter((a) => a.topic === pet.slug))}`,
    },
    { priority: "0.9", changefreq: "weekly" },
  );
}

// دسته + حیوان (غذای خشک گربه، تشویقی سگ، ...)
for (const pc of LANDING.petCategories) {
  const cat = CATEGORIES.find((c) => c.slug === pc.cat);
  const path = petCatPath(pc);
  const trail = [["خانه", "/"], ["فروشگاه", "/shop/"], [cat.name, `/category/${cat.slug}/`], [pc.h1, path]];
  const list = petCatProducts(products, cat.name, pc.pet);
  const brands = LANDING.brands.filter((b) => list.some((p) => brandOf(p, LANDING.brands)?.slug === b.slug));
  const arts = ARTICLES.filter((a) => a.relatedCategory === pc.cat && a.topic === pc.pet).slice(0, 8);
  await emit(
    path,
    {
      title: pc.title,
      description: pc.description,
      jsonLd: [breadcrumbJsonLd(trail), faqJsonLd(pc.faq), itemListLd(list, SITE_URL, pc.h1)],
      body: `${crumbs(trail)}<h1>${esc(pc.h1)}</h1>${pc.lead ? `<p>${esc(pc.lead)}</p>` : ""}${priceLine(list, pc.h1)}${productList(list)}${paras(pc.intro)}${brands.length ? `<h2>برندهای ${esc(pc.h1)}</h2>${brandLinks(brands)}` : ""}${
        arts.length ? `<h2>راهنمای خرید ${esc(pc.h1)}</h2>${articleLinks(arts)}` : ""
      }${faqHtml(pc.faq)}<h2>دسته‌های دیگر ${esc(PET_SLUGS[pc.pet])}</h2>${petCatLinks(LANDING.petCategories.filter((x) => x.pet === pc.pet && x !== pc))}`,
    },
    { priority: "0.9", changefreq: "weekly" },
  );
}

// برندها
await emit(
  "/brands/",
  {
    title: "برندهای غذا و لوازم سگ و گربه در موچولو",
    description: `خرید محصولات اصل ${LANDING.brands.slice(0, 8).map((b) => b.name).join("، ")} و برندهای دیگر غذا، تشویقی، مکمل و لوازم سگ و گربه در پت شاپ موچولو.`,
    jsonLd: breadcrumbJsonLd([["خانه", "/"], ["برندها", "/brands/"]]),
    body: `<h1>برندهای غذا و لوازم سگ و گربه</h1><p>در پت شاپ موچولو محصولات اصل برندهای ایرانی و خارجی غذا، تشویقی، مکمل، شیرخشک، خاک و لوازم سگ و گربه را با قیمت به‌روز پیدا می‌کنید. هر برند صفحه جداگانه دارد که در آن همه محصولات موجود، بازه قیمت، توضیح برند، پاسخ سؤالات رایج و مقاله‌های مرتبط آمده است. برای انتخاب بین برندها، سن و شرایط حیوان و بودجه ماهانه را در نظر بگیرید و اگر مطمئن نیستید با مشاوره رایگان موچولو تماس بگیرید.</p>${brandLinks(LANDING.brands)}`,
  },
  { priority: "0.7", changefreq: "weekly" },
);
for (const b of LANDING.brands) {
  const path = brandPath(b);
  const list = brandProducts(products, b, LANDING.brands);
  const trail = [["خانه", "/"], ["برندها", "/brands/"], [b.name, path]];
  const cats = [...new Set(list.map((p) => p.category))].map((n) => CATEGORIES.find((c) => c.name === n)).filter(Boolean);
  const bArticles = INDEX.articles.filter((a) => a.brands?.includes(b.slug)).slice(0, 8);
  await emit(
    path,
    {
      title: `خرید محصولات ${b.name} (${b.latin}) اصل با قیمت روز`,
      description: b.intro.split(/\n/)[0].slice(0, 158),
      jsonLd: [breadcrumbJsonLd(trail), faqJsonLd(b.faq), itemListLd(list, SITE_URL, `محصولات ${b.name}`), { "@context": "https://schema.org", "@type": "Brand", name: b.latin, alternateName: b.name, url: SITE_URL + path }],
      body: `${crumbs(trail)}<h1>محصولات ${esc(b.name)} ${esc(b.latin)}</h1>${priceLine(list, `محصولات ${b.name} در موچولو`)}${productList(list)}${paras(b.intro)}${
        cats.length ? `<h2>دسته‌بندی‌های مرتبط</h2><ul>${cats.map((c) => `<li><a href="/category/${c.slug}/">${esc(c.name)}</a></li>`).join("")}</ul>` : ""
      }${bArticles.length ? `<h2>مقاله‌ها و راهنمای خرید ${esc(b.name)}</h2>${articleLinks(bArticles)}` : ""}${faqHtml(b.faq)}<h2>برندهای دیگر</h2>${brandLinks(LANDING.brands.filter((x) => x !== b))}`,
    },
    { priority: "0.8", changefreq: "weekly" },
  );
}

// شعبه‌ها
await emit(
  "/branches/",
  {
    title: "شعبه‌های پت شاپ موچولو در تهران و کرج",
    description: "آدرس و تلفن شعبه‌های پت شاپ موچولو در تجریش، سعادت‌آباد، پونک، گوهردشت، عظیمیه و فردیس؛ غذا و لوازم اصل سگ و گربه با مشاوره رایگان.",
    jsonLd: [breadcrumbJsonLd([["خانه", "/"], ["شعبه‌ها", "/branches/"]]), storeJsonLd()],
    body: `<h1>شعبه‌های پت شاپ ${esc(BRAND.name)} در تهران و کرج</h1>${branchList}<p>تلفن: ۰۹۱۹۱۰۰۱۹۴۷</p>`,
  },
  { priority: "0.8" },
);
for (const b of SEO.branches) {
  const info = BRANCHES.find((x) => x.slug === b.slug);
  const path = `/branch/${b.slug}/`;
  const trail = [["خانه", "/"], ["شعبه‌ها", "/branches/"], [`شعبه ${b.name}`, path]];
  const ld = storeJsonLd()["@graph"].find((g) => g["@id"]?.includes(`/branch/${b.slug}/`));
  await emit(
    path,
    {
      title: b.title,
      description: b.description,
      jsonLd: [breadcrumbJsonLd(trail), { "@context": "https://schema.org", ...ld }],
      body: `${crumbs(trail)}<h1>${esc(b.h1)}</h1><p>نشانی: ${esc(info?.address)} — تلفن: ۰۹۱۹۱۰۰۱۹۴۷${info ? neshanLink(info) : ""}</p>${paras(b.intro)}<h2>شعبه‌های دیگر</h2>${branchList}`,
    },
    { priority: "0.8" },
  );
}

// مجله
await emit(
  "/blog/",
  {
    title: "مجله موچولو؛ آموزش نگهداری سگ، گربه، پرنده و حیوانات خانگی",
    description: "آموزش، تغذیه، سلامت و خرید سگ، گربه، مرغ عشق، طوطی، همستر و خرگوش؛ مقاله‌های کاربردی و دقیق از تیم پت شاپ موچولو.",
    jsonLd: breadcrumbJsonLd([["خانه", "/"], ["مجله", "/blog/"]]),
    body: `<h1>مجله ${esc(BRAND.name)}: راهنمای نگهداری حیوانات خانگی</h1>${guideLinks}${Object.entries(TOPICS)
      .map(([t, info]) => `<h2>${esc(info.label)}</h2>${articleLinks(ARTICLES.filter((a) => a.topic === t))}`)
      .join("")}`,
  },
  { priority: "0.8", changefreq: "weekly" },
);

// راهنماهای اصلی (صفحات ستون: سگ، گربه، پرنده، حیوانات کوچک)
for (const g of GUIDES) {
  const info = TOPICS[g.topic];
  const path = `/guide/${g.topic}/`;
  const trail = [["خانه", "/"], ["مجله", "/blog/"], [info.name, path]];
  const list = ARTICLES.filter((a) => a.topic === g.topic);
  const groups = Object.entries(CLUSTERS)
    .map(([c, name]) => [name, list.filter((a) => a.cluster === c)])
    .filter(([, l]) => l.length)
    .map(([name, l]) => `<h2>${esc(name)}</h2>${articleLinks(l)}`)
    .join("");
  await emit(
    path,
    {
      title: g.title,
      description: g.description,
      jsonLd: [articleJsonLd(g, path), breadcrumbJsonLd(trail), faqJsonLd(g.faq)],
      body: `${crumbs(trail)}<article><h1>${esc(g.h1)}</h1><p>${esc(g.author)} — ${esc(g.date)}</p>${contentBody(g)}${
        g.topic === "dog" || g.topic === "cat" ? `<p><a href="/pet/${g.topic}/">خرید غذا و لوازم ${esc(info.name)}</a></p>` : ""
      }${groups}${faqHtml(g.faq)}</article>`,
    },
    { priority: "0.9", changefreq: "weekly", lastmod: g.date },
  );
}

for (const a of ARTICLES) {
  const path = `/blog/${a.slug}/`;
  const info = TOPICS[a.topic] || TOPICS.dog;
  const trail = [["خانه", "/"], ["مجله", "/blog/"], [info.name, `/guide/${a.topic}/`], [a.title, path]];
  const cat = CATEGORIES.find((c) => c.slug === a.relatedCategory);
  const related = [...(a.related || []).map((r) => ARTICLES.find((x) => x.slug === r)).filter(Boolean), ...ARTICLES.filter((x) => x.topic === a.topic && x.slug !== a.slug)].slice(0, 4);
  await emit(
    path,
    {
      title: a.seoTitle || a.title,
      description: a.description,
      image: imageOf(a) || "/brand/europet-banner.webp",
      ogType: "article",
      jsonLd: [articleJsonLd({ ...a, image: imageOf(a) }, path), breadcrumbJsonLd(trail), faqJsonLd(a.faq)],
      body: `${crumbs(trail)}<article><h1>${esc(a.h1)}</h1><p>${esc(a.author)} — ${esc(a.date)}</p>${contentBody(a)}<p><a href="/guide/${a.topic}/">راهنمای کامل نگهداری ${esc(info.name)}</a>${
        cat ? ` — محصولات مرتبط: <a href="/category/${cat.slug}/">${esc(cat.name)}</a>` : ""
      }</p>${faqHtml(a.faq)}<h2>مقاله‌های مرتبط</h2>${articleLinks(related)}</article>`,
    },
    { priority: "0.7", lastmod: a.updated || a.date },
  );
}

// بخش‌های تخصصی محصول برای نسخه بدون جاوااسکریپت (گوگل)
const rows = (list) => `<table>${list.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>`;
function detailsHtml(p) {
  const d = productDetails(p, INFO, products);
  const rs = reviewStats(p);
  const i = d.info;
  return `<h2>معرفی کامل ${esc(p.name)}</h2><h3>برای چه ${p.pet === "سگ" ? "سگی" : p.pet === "گربه" ? "گربه‌ای" : "حیوانی"} مناسب است؟</h3><p><strong>${esc(d.forWhom)}</strong></p><p>${esc(d.why)}</p>${
    i.analysis || i.facts ? `<h3>ترکیبات و آنالیز</h3>${rows([...(i.analysis || []), ...(i.facts || [])])}${i.ingredients ? `<p>مواد تشکیل‌دهنده: ${esc(i.ingredients)}</p>` : ""}${i.nutrients ? `<p>ویتامین‌ها و مواد معدنی: ${esc(i.nutrients)}</p>` : ""}` : ""
  }${i.benefits ? `<h3>مزایا و ویژگی‌ها</h3><ul>${i.benefits.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}${
    i.usage || i.feeding ? `<h3>روش و مقدار مصرف</h3>${i.feeding ? rows([["وزن حیوان", "مقدار روزانه"], ...i.feeding]) : ""}${i.usage ? `<ul>${i.usage.map((u) => `<li>${esc(u)}</li>`).join("")}</ul>` : ""}${i.storage ? `<p>نگهداری: ${esc(i.storage)}</p>` : ""}` : ""
  }${d.showCompare ? `<h3>تفاوت با محصولات مشابه</h3><ul>${d.compare.filter((c) => !c.self).map((c) => `<li><a href="/p/${c.slug}/">${esc(c.name)}</a>${c.for ? ` — ${esc(c.for)}` : ""}${c.protein ? ` — پروتئین ${esc(c.protein)}` : ""}</li>`).join("")}</ul>` : ""}${faqHtml(d.faq)}${
    rs ? `<h3>نظرات خریداران (${rs.avg} از ۵)</h3>${rs.list.map((r) => `<p><strong>${esc(r.name || "خریدار")}</strong>: ${esc(r.text)}</p>`).join("")}` : ""
  }`;
}

// محصولات
for (const p of products) {
  const path = pUrl(p);
  const img = (p.images || [])[0];
  const image = img && img.startsWith("/") ? img : undefined;
  const cs = catSlug(p.category);
  const trail = [["خانه", "/"], ["فروشگاه", "/shop/"], [p.category, cs ? `/category/${cs}/` : "/shop/"], [p.name, path]];
  const guide = productGuide(p);
  const guideLinks = guide.slugs.map((s) => ARTICLES.find((a) => a.slug === s)).filter(Boolean);
  const sameKind = products.filter((x) => x.id !== p.id && (x.category === p.category || x.pet === p.pet)).slice(0, 4);
  await emit(
    path,
    {
      title: productTitle(p),
      description: `خرید ${p.name} اصل از پت شاپ موچولو. ${p.desc}`.slice(0, 160),
      image,
      jsonLd: [productJsonLd(p, image), breadcrumbJsonLd(trail), faqJsonLd(productDetails(p, INFO, products).faq)],
      body: `${crumbs(trail)}<h1>${esc(p.name)}</h1>${image ? `<img src="${image}" alt="${esc(p.name)}" width="420">` : ""}<p>${esc(p.desc)}</p><ul>${(p.features || []).map((f) => `<li>${esc(f)}</li>`).join("")}</ul>${
        Number(p.price) > 0 ? `<p>قیمت: ${Number(p.price).toLocaleString("fa-IR")} تومان</p>` : `<p>${Number(p.stock) > 0 ? "این محصول موجود است. " : ""}قیمت آن روزانه تغییر می‌کند؛ برای قیمت امروز و سفارش با <a href="tel:09191001947">۰۹۱۹۱۰۰۱۹۴۷</a> تماس بگیرید.</p>`
      }<p>برند: ${brandOf(p, LANDING.brands) ? `<a href="${brandPath(brandOf(p, LANDING.brands))}">${esc(p.brand)}</a>` : esc(p.brand || "-")} — مناسب: ${esc(p.pet)}${(() => { const pc = LANDING.petCategories.find((x) => x.cat === cs && PET_SLUGS[x.pet] === p.pet); return pc ? ` — <a href="${petCatPath(pc)}">${esc(pc.h1)}</a>` : ""; })()}</p>${
        guide.tips.length || guide.perKg
          ? `<h2>راهنمای خرید و استفاده</h2>${guide.perKg ? `<p>قیمت هر کیلو: حدود ${guide.perKg.toLocaleString("fa-IR")} تومان</p>` : ""}<ul>${guide.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`
          : ""
      }${detailsHtml(p)}${guideLinks.length ? `<h3>مطالب مفید پیش از خرید</h3>${articleLinks(guideLinks)}` : ""}${sameKind.length ? `<h2>محصولات مرتبط</h2>${productList(sameKind)}` : ""}`,
    },
    { priority: "0.8", images: (p.images || []).filter((x) => x.startsWith("/")), title: p.name },
  );
}

// درباره موچولو (صفحه معرف برند)
{
  const { ABOUT_FAQ } = { ABOUT_FAQ: JSON.parse(await readFile(new URL("../src/data/aboutFaq.json", import.meta.url), "utf8")) };
  await emit(
    "/about/",
    {
      title: "پت شاپ موچولو (Mocholoo) کیست؟ درباره موچولو",
      description: "موچولو (Mocholoo، mocholoo.ir) پت شاپ آنلاین و حضوری با ۶ شعبه در تهران و کرج است؛ غذا و لوازم اصل سگ و گربه با مشاوره رایگان.",
      jsonLd: [storeJsonLd(), faqJsonLd(ABOUT_FAQ)],
      body: `<h1>پت شاپ موچولو (Mocholoo) کیست؟</h1><p>موچولو (به انگلیسی Mocholoo) نام پت شاپ آنلاین و حضوری ماست؛ سایت رسمی mocholoo.ir و اینستاگرام <a href="https://www.instagram.com/${BRAND.instagram}/">@${BRAND.instagram}</a>. نام ما با «م» نوشته می‌شود، نه «کوچولو».</p><p>در موچولو غذا، تشویقی، مکمل، شیرخشک، اسباب‌بازی و لوازم اصل سگ و گربه از برندهایی مثل جوسرا، پرسا، یوروپت، ویسکاس، فلیکس، بیفار و شایر عرضه می‌شود و پیش از هر خرید مشاوره رایگان می‌دهیم.</p><h2>شعبه‌های موچولو</h2>${branchList}<h2>دسترسی سریع</h2><ul><li><a href="/shop/">فروشگاه آنلاین موچولو</a></li><li><a href="/brands/">برندها</a></li><li><a href="/blog/">مجله موچولو</a></li></ul>${faqHtml(ABOUT_FAQ)}`,
    },
    { priority: "0.8" },
  );
}

// تماس و سؤالات متداول: با داده ساختاریافته و متن کامل برای گوگل
{
  const SHOP_FAQ = JSON.parse(await readFile(new URL("../src/data/shopFaq.json", import.meta.url), "utf8"));
  await emit(
    "/contact/",
    {
      title: "تماس با پت شاپ موچولو؛ تلفن، اینستاگرام و آدرس شعبه‌ها",
      description: "شماره تماس، اینستاگرام و آدرس ۶ شعبه پت شاپ موچولو در تهران و کرج؛ برای مشاوره رایگان خرید غذا و لوازم سگ و گربه تماس بگیرید.",
      jsonLd: storeJsonLd(),
      body: `<h1>تماس با پت شاپ موچولو</h1><p>برای سفارش تلفنی، پیگیری سفارش یا مشاوره رایگان انتخاب غذا و لوازم سگ و گربه با ما تماس بگیرید یا به یکی از شعبه‌ها سر بزنید. اینستاگرام: <a href="https://www.instagram.com/${BRAND.instagram}/">@${BRAND.instagram}</a></p><h2>شعبه‌ها</h2>${branchList}`,
    },
    { priority: "0.5" },
  );
  await emit(
    "/faq/",
    {
      title: "سؤالات متداول خرید از پت شاپ موچولو",
      description: "پاسخ سؤالات رایج درباره زمان و هزینه ارسال، پرداخت، اصالت کالا، کد پیگیری و مرجوعی در پت شاپ آنلاین موچولو.",
      jsonLd: faqJsonLd(SHOP_FAQ),
      body: `<h1>سؤالات متداول خرید از پت شاپ موچولو</h1>${SHOP_FAQ.map((f) => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join("")}<p><a href="/shop/">فروشگاه آنلاین موچولو</a> — <a href="/contact/">تماس با ما</a></p><h2>شعبه‌ها</h2>${branchList}`,
    },
    { priority: "0.5" },
  );
}

// صفحات ثابت (محتوای اصلی را React می‌سازد؛ اینجا عنوان و توضیحات درست برای خزنده)
for (const [path, title, description] of [
  ["/terms/", "قوانین و شرایط خرید", "قوانین خرید، ارسال، پرداخت و مرجوعی کالا در پت شاپ موچولو."],
  ["/privacy/", "حریم خصوصی", "سیاست حفظ حریم خصوصی کاربران پت شاپ موچولو."],
]) {
  await emit(path, { title, description, body: `<h1>${esc(title)}</h1><p>${esc(description)}</p>${branchList}` }, { priority: "0.4" });
}

// نقشه سایت با تصاویر محصولات
const today = new Date().toISOString().slice(0, 10);
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls
  .map(
    (u) =>
      `  <url><loc>${SITE_URL}${u.path}</loc><lastmod>${u.lastmod || today}</lastmod>${u.changefreq ? `<changefreq>${u.changefreq}</changefreq>` : ""}<priority>${u.priority || "0.5"}</priority>${(u.images || [])
        .map((i) => `<image:image><image:loc>${SITE_URL}${i}</image:loc><image:title>${esc(u.title)}</image:title></image:image>`)
        .join("")}</url>`,
  )
  .join("\n")}
</urlset>
`;
await writeFile(join(DIST, "sitemap.xml"), xml);

// معرفی‌نامه سایت برای دستیارهای هوش مصنوعی (قالب llmstxt.org). گوگل از این فایل استفاده نمی‌کند؛ برای بقیه دستیارهاست.
{
  const SHOP_FAQ = JSON.parse(await readFile(new URL("../src/data/shopFaq.json", import.meta.url), "utf8"));
  const link = (name, path, note) => `- [${name}](${SITE_URL}${path})${note ? `: ${note}` : ""}`;
  const priced = products.filter((p) => Number(p.price) > 0);
  const llms = [
    `# ${BRAND.siteName} (Mocholoo)`,
    `> پت شاپ آنلاین و حضوری موچولو با ${fa(BRANCHES.length)} شعبه در تهران و کرج؛ فروش غذا، تشویقی، مکمل و لوازم سگ و گربه. سایت رسمی: ${SITE_URL} — تلفن: ۰۹۱۹۱۰۰۱۹۴۷ — به‌روزرسانی: ${today}`,
    `## خرید\n${[link("فروشگاه", "/shop/"), ...CATEGORIES.map((c) => link(c.name, `/category/${c.slug}/`)), ...LANDING.petCategories.map((x) => link(x.h1, petCatPath(x)))].join("\n")}`,
    `## شعبه‌ها\n${BRANCHES.map((b) => link(`شعبه ${b.name}`, `/branch/${b.slug}/`, b.address)).join("\n")}`,
    `## ارسال، پرداخت و مرجوعی\n${SHOP_FAQ.map((f) => `- ${f.q} ${f.a}`).join("\n")}`,
    `## محصولات دارای قیمت (تومان، ${today})\n${priced.map((p) => link(p.name, pUrl(p), `${fa(p.price)} تومان${Number(p.stock) > 0 ? "، موجود" : "، ناموجود"}`)).join("\n")}`,
    `## برندها\n${LANDING.brands.map((b) => link(`${b.name} (${b.latin})`, brandPath(b))).join("\n")}`,
    `## راهنماهای نگهداری\n${GUIDES.map((g) => link(g.h1, `/guide/${g.topic}/`)).join("\n")}`,
    `## مقاله‌ها\n${ARTICLES.map((a) => link(a.title, `/blog/${a.slug}/`, a.description)).join("\n")}`,
  ].join("\n\n");
  await writeFile(join(DIST, "llms.txt"), `${llms}\n`);
}
console.log(`prerender: ${urls.length} صفحه کامل + sitemap ساخته شد`);
