// ارسال یک بازدید صفحه به تابع track (بدون کوکی و اطلاعات شخصی)
import { storage } from "./utils";

let first = true;
let counting = false; // بعد از اولین بازدید شمرده‌شده روشن می‌شود؛ پس کلیک‌های مدیر حساب نمی‌شود
export function trackView(path) {
  if (navigator.webdriver || /^(localhost|127\.)/.test(location.hostname)) return;
  counting = true;
  const today = new Date().toISOString().slice(0, 10);
  const newVisitor = storage.get("mch-seen", "") !== today;
  if (newVisitor) storage.set("mch-seen", today);
  const body = JSON.stringify({
    path,
    newVisitor,
    ref: first ? document.referrer : "",
    ...(newVisitor && { mobile: matchMedia("(max-width: 768px)").matches }),
  });
  first = false;
  send(body);
}

function send(body) {
  try {
    if (!navigator.sendBeacon?.("/.netlify/functions/track", new Blob([body], { type: "application/json" })))
      fetch("/.netlify/functions/track", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch {
    /* آمار نباید سایت را خراب کند */
  }
}

// شمارش بی‌نام کارهای مهم مشتری: call | whatsapp | cart | checkout | order
export function trackEvent(event) {
  if (counting) send(JSON.stringify({ path: location.pathname, event }));
}

// همه لینک‌های تماس و واتساپ سایت یک‌جا شمرده می‌شوند
if (typeof document !== "undefined")
  document.addEventListener(
    "click",
    (e) => {
      const href = e.target.closest?.("a[href]")?.getAttribute("href") || "";
      if (href.startsWith("tel:")) trackEvent("call");
      else if (href.startsWith("https://wa.me/")) trackEvent("whatsapp");
    },
    true,
  );
