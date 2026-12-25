// قبل از vite build: آخرین فهرست محصولات را از Firestore می‌گیرد تا صفحه محصول بدون انتظار برای پایگاه داده باز شود.
// این فقط نمای اولیه است؛ چند ثانیه بعد قیمت و موجودی زنده جایش را می‌گیرد. اگر Firestore در دسترس نبود، نسخه قبلی می‌ماند.
import { readFile, writeFile } from "node:fs/promises";

const FIREBASE = JSON.parse(await readFile(new URL("../src/firebase.config.json", import.meta.url), "utf8"));
const OUT = new URL("../src/data/productsSnapshot.json", import.meta.url);
const KEYS = ["slug", "name", "brand", "category", "pet", "images", "imageUrl", "badge", "desc", "features", "price", "comparePrice", "stock", "featured", "order", "reviews"];

function value(v) {
  if ("integerValue" in v) return Number(v.integerValue);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(value);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, value(x)]));
  return Object.values(v)[0];
}

try {
  const out = [];
  let token = "";
  do {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/products?pageSize=300&key=${FIREBASE.apiKey}${token ? `&pageToken=${token}` : ""}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    for (const d of j.documents || []) {
      const p = value({ mapValue: { fields: d.fields } });
      if (p.active === false) continue;
      const slim = { id: d.name.split("/").pop() };
      for (const k of KEYS) if (p[k] !== undefined && p[k] !== null && p[k] !== "") slim[k] = p[k];
      if (p.createdAt) slim.createdAt = { seconds: Math.floor(Date.parse(p.createdAt) / 1000) || 0 };
      out.push(slim);
    }
    token = j.nextPageToken || "";
  } while (token);
  if (!out.length) throw new Error("empty");
  await writeFile(OUT, JSON.stringify(out));
  console.log(`snapshot: ${out.length} محصول`);
} catch (e) {
  console.log(`snapshot: محصولات تازه خوانده نشد (${e.message}) — نسخه قبلی استفاده می‌شود`);
}
