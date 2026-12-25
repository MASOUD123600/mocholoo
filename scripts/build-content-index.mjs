// قبل از vite build: از مقاله‌ها و راهنماهای public/content یک فهرست سبک می‌سازد
// (متن کامل هر مقاله فقط وقتی همان صفحه باز می‌شود دانلود می‌شود تا سایت سنگین نشود)
import { readdir, readFile, writeFile } from "node:fs/promises";

const dir = (p) => new URL(`../public/content/${p}/`, import.meta.url);
const readAll = async (p) => {
  const files = (await readdir(dir(p))).filter((f) => f.endsWith(".json"));
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(new URL(f, dir(p)), "utf8"))));
};

// برندهایی که در متن هر مقاله آمده‌اند (برای لینک «مقاله‌های مرتبط» در صفحه هر برند)
const LANDING = JSON.parse(await readFile(new URL("../src/data/landing.json", import.meta.url), "utf8"));
const brandsIn = (a) => {
  const text = JSON.stringify(a).toLowerCase();
  // «مفید» کلمه رایج فارسی هم هست؛ فقط لینک یا نام لاتین آن شمرده می‌شود
  const names = (b) => (b.slug === "mofid" ? ["mofeed", "mofid", "[مفید"] : [b.name, b.latin, ...(b.aliases || [])]);
  const found = LANDING.brands.filter((b) => names(b).some((n) => n && text.includes(String(n).toLowerCase()))).map((b) => b.slug);
  return found.length ? found : undefined;
};
// عکس واقعی داخل مقاله (اگر هست) برای گوگل و پیش‌نمایش لینک
const imageIn = (a) => (a.sections || []).map((s) => s.image?.src).find(Boolean);
const articles = (await readAll("articles"))
  .map((a) => {
    const { slug, topic, cluster, title, seoTitle, description, date, updated, relatedCategory, readMinutes } = a;
    return { slug, topic, cluster, title, seoTitle, description, date, updated, relatedCategory, readMinutes, image: imageIn(a), brands: brandsIn(a) };
  })
  .sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.slug.localeCompare(b.slug));
const guides = (await readAll("guides")).map(({ topic, title, description, h1 }) => ({ topic, title, description, h1 }));

await writeFile(new URL("../src/data/contentIndex.json", import.meta.url), JSON.stringify({ articles, guides }));
console.log(`content index: ${articles.length} مقاله، ${guides.length} راهنما`);
