import React from "react";

const variants: Record<string, string> = {
  present: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  absent: "bg-rose-50 text-rose-700 ring-rose-200",
  late: "bg-amber-50 text-amber-700 ring-amber-200",
  qr: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  manual: "bg-slate-100 text-slate-700 ring-slate-200",
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  inactive: "bg-slate-100 text-slate-600 ring-slate-200",
  info: "bg-sky-50 text-sky-700 ring-sky-200",
};

export function Badge({
  variant = "info",
  children,
}: {
  variant?: keyof typeof variants | string;
  children: React.ReactNode;
}) {
  const cls = variants[variant] || variants.info;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${cls}`}
    >
      {children}
    </span>
  );
}
