"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useState } from "react";

export type NavItem = { href: string; label: string; badge?: number };

export function Nav({ items, user }: { items: NavItem[]; user: { nama: string; role: string } }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (h: string) => (h === "/" || h === "/mitra" ? path === h : path.startsWith(h));
  const links = (
    <ul className="flex flex-col gap-0.5">
      {items.map((it) => (
        <li key={it.href}>
          <Link
            href={it.href}
            onClick={() => setOpen(false)}
            className={clsx(
              "flex items-center justify-between rounded-md px-3 py-2 text-sm",
              active(it.href) ? "bg-accent-soft font-medium text-accent" : "text-fg hover:bg-surface-2",
            )}
          >
            {it.label}
            {it.badge ? <span className="pill bg-clay text-white">{it.badge}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
  const foot = (
    <div className="border-t border-line pt-3 text-xs text-muted">
      <div className="font-medium text-fg">{user.nama}</div>
      <div className="capitalize">{user.role}</div>
      <form action="/logout" method="post" className="mt-2">
        <button className="btn btn-sm">Keluar</button>
      </form>
    </div>
  );
  return (
    <>
      {/* Ponsel: bilah atas + menu lipat */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <span className="font-display font-semibold">IOB Kebun</span>
        <button className="btn btn-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "Tutup" : "Menu"}
        </button>
      </header>
      {open ? (
        <div className="fixed inset-x-0 top-[53px] bottom-0 z-20 overflow-y-auto bg-surface p-4 lg:hidden">
          {links}
          <div className="mt-4">{foot}</div>
        </div>
      ) : null}
      {/* Komputer: sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-line bg-surface p-4 lg:flex">
        <div className="min-h-0 overflow-y-auto">
          <div className="mb-5 px-3">
            <div className="font-display text-lg font-semibold">IOB Kebun</div>
            <div className="text-xs text-muted">Island Organics Bali</div>
          </div>
          {links}
        </div>
        {foot}
      </aside>
    </>
  );
}
