// ثبت نظر خریدار: فقط کسی که این محصول را واقعاً خریده (سفارش پرداخت‌شده دارد) می‌تواند نظر بدهد.
// نظر به صف خصوصی private/reviews می‌رود و تا مدیر تأیید نکند روی سایت نمی‌آید.
import { admin, json, notifyAdmin } from "../lib/shared.mjs";

const PAID = ["پرداخت شده", "در حال آماده‌سازی", "ارسال شده", "تحویل داده شد"];

export const handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "method" });
  const token = (event.headers.authorization || event.headers.Authorization || "").replace(/^Bearer\s+/i, "");
  let u;
  try {
    u = await admin().auth.verifyIdToken(token);
  } catch {
    return json(401, { error: "برای ثبت نظر وارد حساب کاربری شوید" });
  }
  const { productId, rating, text, name } = JSON.parse(event.body || "{}");
  const r = Math.round(Number(rating));
  const body = String(text || "").trim().slice(0, 800);
  const who = String(name || "").trim().slice(0, 40) || "خریدار موچولو";
  if (!/^[A-Za-z0-9_-]{2,80}$/.test(productId || "") || !(r >= 1 && r <= 5) || body.length < 10) return json(400, { error: "امتیاز و متن نظر (حداقل ۱۰ حرف) را کامل کنید" });

  const { db } = admin();
  const orders = await db.collection("orders").where("userId", "==", u.uid).get();
  const bought = orders.docs.some((d) => PAID.includes(d.data().status) && (d.data().items || []).some((i) => i.id === productId));
  if (!bought) return json(403, { error: "فقط خریداران این محصول می‌توانند نظر بدهند" });

  const id = `${productId}__${u.uid}`;
  await db.doc("private/reviews").set({ items: { [id]: { productId, uid: u.uid, name: who, rating: r, text: body, at: new Date().toISOString() } } }, { merge: true });
  notifyAdmin?.(`💬 نظر جدید برای ${productId} (${r} از ۵): ${body.slice(0, 120)}`);
  return json(200, { ok: true });
};
