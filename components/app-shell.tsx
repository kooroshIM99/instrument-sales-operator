"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Bot, Boxes, Inbox, Menu, MessageSquareText, ShieldCheck, X } from "lucide-react";
import { useState } from "react";

const navigation = [
  { href: "/demo", label: "دموی هدایت‌شده", icon: Bot },
  { href: "/ops", label: "صندوق استعلام‌ها", icon: Inbox },
  { href: "/request", label: "گفتگو با عامل", icon: MessageSquareText },
  { href: "/catalog", label: "کاتالوگ فنی", icon: Boxes },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <div className="app-frame">
      <div className="concept-banner">
        <ShieldCheck size={15} />
        طرح مفهومی غیررسمی — داده‌های قیمت و موجودی نمایشی‌اند و هیچ پیامی خارج از برنامه ارسال نمی‌شود.
      </div>
      <button className="mobile-menu" aria-label="باز کردن منو" onClick={() => setOpen(true)}><Menu /></button>
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <button className="sidebar-close" aria-label="بستن منو" onClick={() => setOpen(false)}><X /></button>
        <Link href="/demo" className="brand" onClick={() => setOpen(false)}>
          <div className="brand-mark">OI</div>
          <div><strong>ONLINE</strong><span>INSTRUMENT</span></div>
        </Link>
        <div className="operator-label"><span className="status-dot" /> اپراتور فروش هوشمند</div>
        <nav>
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href === "/ops" && pathname.startsWith("/ops/"));
            return <Link key={href} href={href} className={active ? "nav-active" : ""} onClick={() => setOpen(false)}><Icon size={19} /><span>{label}</span></Link>;
          })}
        </nav>
        <div className="sidebar-note">
          <BookOpen size={18} />
          <div><strong>مبنای داده</strong><span>۱۶۴ صفحه محصول عمومی + هسته دقیق ترانسمیتر فشار</span></div>
        </div>
      </aside>
      {open && <button className="sidebar-backdrop" aria-label="بستن منو" onClick={() => setOpen(false)} />}
      <main className="main-content">{children}</main>
    </div>
  );
}
