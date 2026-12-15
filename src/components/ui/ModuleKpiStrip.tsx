import React from 'react';

export interface KpiCardItem {
  label: string;
  value: string | number;
  sublabel?: string;
  badge?: string;
  accent?: 'navy' | 'blue' | 'emerald' | 'amber' | 'red' | 'slate';
  icon?: React.ReactNode;
}

const ACCENT_MAP: Record<NonNullable<KpiCardItem['accent']>, { border: string; iconBg: string; badge: string }> = {
  navy: {
    border: 'border-t-[#0B1F3A]',
    iconBg: 'bg-slate-100 text-[#0B1F3A]',
    badge: 'bg-slate-100 text-slate-700',
  },
  blue: {
    border: 'border-t-[#0056A4]',
    iconBg: 'bg-blue-50 text-[#0056A4]',
    badge: 'bg-blue-50 text-[#0056A4]',
  },
  emerald: {
    border: 'border-t-emerald-600',
    iconBg: 'bg-emerald-50 text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-700',
  },
  amber: {
    border: 'border-t-amber-500',
    iconBg: 'bg-amber-50 text-amber-700',
    badge: 'bg-amber-50 text-amber-700',
  },
  red: {
    border: 'border-t-[#D9232E]',
    iconBg: 'bg-red-50 text-[#D9232E]',
    badge: 'bg-red-50 text-[#D9232E]',
  },
  slate: {
    border: 'border-t-slate-400',
    iconBg: 'bg-slate-100 text-slate-600',
    badge: 'bg-slate-100 text-slate-600',
  },
};

export const ModuleKpiStrip: React.FC<{ items: KpiCardItem[] }> = ({ items }) => {
  if (items.length === 0) return null;
  const gridCols =
    items.length <= 2
      ? 'sm:grid-cols-2'
      : items.length === 3
        ? 'sm:grid-cols-3'
        : items.length === 4
          ? 'sm:grid-cols-2 lg:grid-cols-4'
          : items.length === 5
            ? 'sm:grid-cols-2 lg:grid-cols-5'
            : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6';

  return (
    <div className={`grid grid-cols-1 ${gridCols} gap-3.5 mb-5`}>
      {items.map((item) => {
        const style = ACCENT_MAP[item.accent ?? 'blue'];
        return (
          <div
            key={item.label}
            className={`bg-white border border-slate-200 border-t-2 ${style.border} rounded-lg px-4 py-3.5 shadow-2xs flex flex-col justify-between`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {item.label}
              </span>
              {item.icon && (
                <div
                  className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${style.iconBg}`}
                >
                  {item.icon}
                </div>
              )}
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-lg font-extrabold text-slate-900 tabular-nums leading-tight">
                {item.value}
              </span>
              {item.badge && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums shrink-0 ${style.badge}`}
                >
                  {item.badge}
                </span>
              )}
            </div>
            {item.sublabel && (
              <div className="text-[11px] text-slate-500 mt-1 truncate">{item.sublabel}</div>
            )}
          </div>
        );
      })}
    </div>
  );
};
