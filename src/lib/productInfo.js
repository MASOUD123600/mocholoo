// بخش‌های تخصصی صفحه محصول (برای چه حیوانی مناسب است، آنالیز، مصرف، مقایسه، سؤالات) — مشترک بین React و prerender
import { pricePerKg } from "./productGuide.js";

const PET = { "گربه": "گربه", "سگ": "سگ", "سگ و گربه": "سگ و گربه" };
const fa = (n) => Number(n).toLocaleString("fa-IR");

// برای محصولاتی که متن اختصاصی ندارند، توضیح کلی بر اساس دسته
const GENERIC = {
  "غذای خشک": (pet) => [`${pet} سالم، متناسب با سن و جثه‌ای که روی بسته آمده است.`, "غذای خشک کامل، پایه تغذیه روزانه است؛ نگهداری‌اش آسان است و جویدن دانه‌ها به تمیزی دندان کمک می‌کند."],
  "غذای مرطوب": (pet) => [`${pet} بدغذا، مسن یا ${pet}ی که کم آب می‌خورد.`, "غذای مرطوب رطوبت بالایی دارد، خوش‌خوراک است و می‌شود کنار غذای خشک برای تنوع داد."],
  "تشویقی و اسنک": (pet) => [`پاداش، آموزش و سرگرمی ${pet}.`, "تشویقی را کم و در لحظه رفتار درست بدهید؛ بیشتر از حدود ۱۰ درصد کالری روزانه نشود."],
  "مکمل و ویتامین": (pet) => [`${pet} با نیاز خاص (رشد، سن بالا، نقاهت یا مشکل پوست و مو)، با نظر دامپزشک.`, "مکمل جای غذای کامل را نمی‌گیرد و فقط وقتی لازم است استفاده شود."],
  "شیرخشک": () => ["نوزاد بی‌مادر یا کم‌شیر.", "شیر گاو برای نوزاد سگ و گربه مناسب نیست؛ شیرخشک مخصوص طبق جدول بسته آماده شود."],
  "اسباب‌بازی": (pet) => [`${pet} خانگی که به بازی و تحرک روزانه نیاز دارد.`, "بازی روزانه استرس، رفتارهای مخرب و اضافه‌وزن را کم می‌کند."],
  "لباس و پوشاک": () => ["حیوانات کوچک، کم‌مو یا مسن در هوای سرد.", "سایز را با اندازه دور سینه و طول پشت انتخاب کنید."],
  "بهداشت و نظافت": (pet) => [`نظافت و بهداشت روزانه ${pet}.`, "از محصولات مخصوص حیوانات استفاده کنید؛ شامپو و لوازم انسان مناسب نیستند."],
  "لوازم و تجهیزات": (pet) => [`راحتی روزمره ${pet} و صاحبش.`, "پیش از خرید، ابعاد محصول را با جثه حیوان مقایسه کنید."],
};

export function productDetails(p, INFO = {}, products = []) {
  const info = INFO[p.id] || {};
  const pet = PET[p.pet] || "حیوان";
  const gen = (GENERIC[p.category] || GENERIC["لوازم و تجهیزات"])(pet === "سگ و گربه" ? "حیوان" : pet);
  const forWhom = info.for || gen[0];
  const why = info.why || `${p.desc || ""} ${gen[1]}`.trim();
  const an = Object.fromEntries(info.analysis || []);
  // مقایسه با محصولات مشابه همان دسته و همان حیوان
  const same = products.filter((x) => x.id !== p.id && x.active !== false && x.category === p.category && (x.pet === p.pet || x.pet === "سگ و گربه" || p.pet === "سگ و گربه"));
  const compare = [p, ...same.sort((a, b) => (INFO[b.id]?.analysis ? 1 : 0) - (INFO[a.id]?.analysis ? 1 : 0)).slice(0, 3)].map((x) => {
    const a = Object.fromEntries(INFO[x.id]?.analysis || []);
    return { id: x.id, slug: x.slug || x.id, name: x.name, self: x.id === p.id, protein: a["پروتئین"] || "", fat: a["چربی"] || "", fiber: a["فیبر"] || "", perKg: pricePerKg(x), for: INFO[x.id]?.for || "" };
  });
  const showCompare = compare.length > 1;
  const fact = (k) => (info.facts || []).find((f) => f[0] === k)?.[1];
  const faq = [];
  faq.push({ q: `${p.name} برای چه ${pet === "سگ و گربه" ? "حیوانی" : pet + "ی"} مناسب است؟`, a: `${forWhom} ${info.why ? info.why.split("؛")[0].split(".")[0] + "." : ""}`.trim() });
  if (fact("سن مناسب") || fact("رده سنی")) faq.push({ q: "از چه سنی می‌شود استفاده کرد؟", a: `طبق مشخصات سازنده: ${fact("سن مناسب") || fact("رده سنی")}.` });
  if (info.feeding?.length) faq.push({ q: "روزانه چقدر بدهیم؟", a: `بر اساس وزن: ${info.feeding.map(([w, g]) => `${w}: ${g}`).join("، ")}. مقدار را با تحرک و وزن حیوان تنظیم کنید.` });
  else if (info.usage?.length) faq.push({ q: "روش و مقدار مصرف چیست؟", a: info.usage.join(" ") });
  if (an["پروتئین"]) faq.push({ q: "پروتئین و چربی این محصول چقدر است؟", a: `طبق مشخصات: پروتئین ${an["پروتئین"]}${an["چربی"] ? `، چربی ${an["چربی"]}` : ""}${an["فیبر"] ? `، فیبر ${an["فیبر"]}` : ""}. عدد دقیق روی بسته درج شده است.` });
  const other = compare.find((c) => !c.self);
  if (other) faq.push({ q: `فرق ${p.name} با ${other.name} چیست؟`, a: `${other.for ? `${other.name} بیشتر برای ${other.for.replace(/\.$/, "")} است؛ ` : ""}${p.name} برای ${forWhom.replace(/\.$/, "")}.${other.perKg && compare[0].perKg ? ` قیمت هر کیلو: ${fa(compare[0].perKg)} در برابر ${fa(other.perKg)} تومان.` : ""}` });
  if (info.storage || /غذا|تشویقی|کنسرو|پوچ/.test(p.name)) faq.push({ q: "چطور نگهداری کنیم؟", a: info.storage || "در جای خشک و خنک و دور از نور مستقیم؛ بسته باز شده را محکم ببندید." });
  faq.push({ q: "این محصول اصل است؟", a: "بله. موچولو فقط کالای اصل و تاریخ‌دار عرضه می‌کند و تاریخ مصرف پیش از ارسال بررسی می‌شود." });
  return { info, forWhom, why, compare, showCompare, faq };
}

// امتیاز و نظرهای تأییدشده (ذخیره در سند محصول) برای نمایش و کد گوگل
export function reviewStats(p) {
  const list = (p.reviews || []).filter((r) => r && r.rating);
  if (!list.length) return null;
  const avg = list.reduce((s, r) => s + Number(r.rating), 0) / list.length;
  return { list, avg: Math.round(avg * 10) / 10, count: list.length };
}
