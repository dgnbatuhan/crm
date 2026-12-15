import React from 'react';
import { Sliders } from 'lucide-react';
import { useCRM } from '../../context/CRMContext';
import { CustomFieldDef } from '../../types/crm';

interface CustomFieldsSectionProps {
  table: CustomFieldDef['table'];
  values: Record<string, string | number | boolean> | undefined;
  onChange: (next: Record<string, string | number | boolean>) => void;
  readOnly?: boolean;
  compact?: boolean;
}

export const CustomFieldsSection: React.FC<CustomFieldsSectionProps> = ({
  table,
  values,
  onChange,
  readOnly = false,
  compact = false,
}) => {
  const { systemSettings } = useCRM();
  const fields = systemSettings.customFields.filter(
    (f) => f.table === table && f.active
  );

  if (fields.length === 0) return null;

  const current = values ?? {};

  const setField = (key: string, val: string | number | boolean) => {
    onChange({ ...current, [key]: val });
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#0B1F3A]">
          <Sliders className="w-3.5 h-3.5 text-[#0056A4]" />
          Dinamik Özel Alanlar ({table})
        </div>
        <span className="text-[10px] text-slate-500">
          {fields.length} aktif şema alanı • Sistem Ayarları&apos;ndan yönetilir
        </span>
      </div>

      <div
        className={`grid grid-cols-1 ${
          compact ? 'md:grid-cols-2' : 'md:grid-cols-3'
        } gap-2.5`}
      >
        {fields.map((f) => {
          const val = current[f.fieldKey];
          if (f.type === 'CheckBox') {
            return (
              <label
                key={f.id}
                className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  disabled={readOnly}
                  onChange={(e) => setField(f.fieldKey, e.target.checked)}
                  className="rounded border-slate-300 text-[#0056A4]"
                />
                <span className="font-medium">
                  {f.label}
                  {f.required && <span className="text-[#D9232E] ml-0.5">*</span>}
                </span>
              </label>
            );
          }

          return (
            <div key={f.id} className="space-y-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {f.label}
                {f.required && <span className="text-[#D9232E] ml-0.5">*</span>}
              </label>
              {f.type === 'SelectBox' ? (
                <select
                  value={String(val ?? '')}
                  disabled={readOnly}
                  onChange={(e) => setField(f.fieldKey, e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 disabled:bg-slate-100"
                >
                  <option value="">Seçiniz...</option>
                  <option value="Evet / Uygun">Evet / Uygun</option>
                  <option value="Hayır / Beklemede">Hayır / Beklemede</option>
                  <option value="Standart">Standart</option>
                  <option value="Özel / Proje">Özel / Proje</option>
                </select>
              ) : (
                <input
                  type={
                    f.type === 'Number'
                      ? 'number'
                      : f.type === 'Date'
                        ? 'date'
                        : 'text'
                  }
                  value={val === undefined || val === null ? '' : String(val)}
                  disabled={readOnly}
                  placeholder={f.fieldKey}
                  onChange={(e) =>
                    setField(
                      f.fieldKey,
                      f.type === 'Number' ? Number(e.target.value) : e.target.value
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 disabled:bg-slate-100"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
