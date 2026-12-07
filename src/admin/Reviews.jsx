// تأیید نظرهای خریداران: نظرها از صف خصوصی private/reviews خوانده می‌شوند؛ با تأیید به سند محصول اضافه و روی سایت نمایش داده می‌شوند
import { useEffect, useState } from "react";
import { arrayUnion, deleteField, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useApp } from "../store/AppContext";
import { Spinner } from "../components/ui";
import { toFa } from "../lib/utils";

const Q = doc(db, "private", "reviews");

export default function Reviews() {
  const { notify, productMap } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => onSnapshot(Q, (s) => setItems(s.data()?.items || {}), () => setItems({})), []);
  if (!items) return <div className="center-load"><Spinner /></div>;
  const list = Object.entries(items).sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));

  const approve = async (id, r) => {
    try {
      await updateDoc(doc(db, "products", r.productId), { reviews: arrayUnion({ name: r.name, rating: r.rating, text: r.text, at: r.at }) });
      await updateDoc(Q, { [`items.${id}`]: deleteField() });
      notify("نظر تأیید شد و روی صفحه محصول نمایش داده می‌شود");
    } catch {
      notify("تأیید ناموفق بود", "err");
    }
  };
  const reject = async (id) => {
    if (!window.confirm("این نظر حذف شود؟")) return;
    await updateDoc(Q, { [`items.${id}`]: deleteField() });
    notify("نظر حذف شد");
  };

  return (
    <div className="stack">
      <div className="card soft"><h3 className="card-title">💬 نظرهای در انتظار تأیید ({toFa(list.length)})</h3>
        <p className="muted small">فقط کسانی که محصول را خریده‌اند (سفارش پرداخت‌شده دارند) می‌توانند نظر بدهند. پس از تأیید، نظر و امتیاز در صفحه محصول و نتایج گوگل نمایش داده می‌شود.</p></div>
      {list.length === 0 && <div className="card"><p className="muted">فعلاً نظر جدیدی نیست.</p></div>}
      {list.map(([id, r]) => (
        <div className="card" key={id}>
          <div className="row-between wrap"><b>{productMap[r.productId]?.name || r.productId}</b><span className="stars">{"★".repeat(r.rating)}</span></div>
          <p>{r.text}</p>
          <p className="muted small">{r.name} • {new Date(r.at).toLocaleDateString("fa-IR")}</p>
          <div className="row-gap"><button className="btn btn-p btn-sm" onClick={() => approve(id, r)}>تأیید و نمایش</button><button className="btn btn-ghost btn-sm" onClick={() => reject(id)}>حذف</button></div>
        </div>
      ))}
    </div>
  );
}
