import React, { useState } from 'react';
import { Bot, Clock, Plus, Power, Zap } from 'lucide-react';
import { useCRM } from '../../context/CRMContext';
import { PipelineStageId } from '../../types/crm';
import { AccessDeniedBanner, Modal, PageHeader } from '../ui/CorporateUI';

const STAGE_COLS: { id: PipelineStageId; label: string; headerCls: string }[] = [
  { id: 'quote', label: '1. Teklif', headerCls: 'bg-sky-600 text-white' },
  { id: 'order', label: '2. Sipariş', headerCls: 'bg-blue-700 text-white' },
  { id: 'preparation', label: '3. Ürün Hazırlık', headerCls: 'bg-indigo-600 text-white' },
  { id: 'shipment', label: '4. Sevkiyat', headerCls: 'bg-amber-600 text-white' },
  { id: 'startup', label: '5. Startup', headerCls: 'bg-teal-600 text-white' },
  { id: 'maintenance', label: '6. Bakım / Garanti', headerCls: 'bg-emerald-600 text-white' },
  { id: 'invoice', label: '7. Fatura', headerCls: 'bg-[#0B1F3A] text-white' },
];

export const AutomationModule: React.FC = () => {
  const { state, hasModulePerm, toggleAutomationRule, addAutomationRule } = useCRM();
  const perm = hasModulePerm('automation');

  const [createOpen, setCreateOpen] = useState(false);
  const [stage, setStage] = useState<PipelineStageId>('quote');
  const [kind, setKind] = useState<'trigger' | 'robot'>('robot');
  const [title, setTitle] = useState('');
  const [timing, setTiming] = useState('Hemen');
  const [targetRole, setTargetRole] = useState('Sorumlu Kişi');

  if (!perm.view) {
    return <AccessDeniedBanner moduleName="Otomasyon Kuralları (Robotlar)" />;
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addAutomationRule({
      stage,
      kind,
      title: title.trim(),
      timing: kind === 'trigger' ? 'Tetikleyici' : timing,
      targetRole,
      enabled: true,
    });
    setTitle('');
    setCreateOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Otomasyon Kuralları"
        actions={
          perm.create && (
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#143057]"
            >
              <Plus className="w-4 h-4" />
              Yeni Robot / Tetikleyici Ekle
            </button>
          )
        }
      />

      <div className="flex gap-3 overflow-x-auto pb-4">
        {STAGE_COLS.map((col) => {
          const rules = state.automationRules.filter((r) => r.stage === col.id);
          const triggers = rules.filter((r) => r.kind === 'trigger');
          const robots = rules.filter((r) => r.kind === 'robot');
          return (
            <div
              key={col.id}
              className="w-60 shrink-0 bg-white border border-slate-200 rounded-lg shadow-2xs flex flex-col overflow-hidden"
            >
              <div className={`px-3 py-2.5 text-xs font-bold ${col.headerCls}`}>
                {col.label}
              </div>

              {/* Swimlane 1: Triggers */}
              <div className="p-2.5 bg-amber-50/40 border-b border-slate-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-2 flex items-center gap-1">
                  <Zap className="w-3 h-3" /> Tetikleyiciler ({triggers.length})
                </div>
                <div className="space-y-1.5">
                  {triggers.map((t) => (
                    <div
                      key={t.id}
                      className={`p-2 rounded border text-[11px] transition-opacity ${
                        t.enabled
                          ? 'bg-white border-amber-200 text-slate-800'
                          : 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-semibold leading-snug">{t.title}</span>
                        {perm.edit && (
                          <button
                            onClick={() => toggleAutomationRule(t.id)}
                            title={t.enabled ? 'Pasife Al' : 'Aktif Et'}
                            className={`p-0.5 rounded ${
                              t.enabled ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="text-[10px] text-amber-700 mt-1">{t.targetRole}</div>
                    </div>
                  ))}
                  {triggers.length === 0 && (
                    <div className="text-[10px] text-slate-400 italic">Tetikleyici yok</div>
                  )}
                </div>
              </div>

              {/* Swimlane 2: Robots */}
              <div className="p-2.5 flex-1 bg-slate-50/50">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0056A4] mb-2 flex items-center gap-1">
                  <Bot className="w-3 h-3" /> Otomasyon Robotları ({robots.length})
                </div>
                <div className="space-y-2">
                  {robots.map((r) => (
                    <div
                      key={r.id}
                      className={`p-2.5 rounded border text-[11px] transition-opacity ${
                        r.enabled
                          ? 'bg-white border-blue-200 text-slate-800 shadow-2xs'
                          : 'bg-slate-100 border-slate-200 text-slate-400 opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-semibold leading-snug">{r.title}</span>
                        {perm.edit && (
                          <button
                            onClick={() => toggleAutomationRule(r.id)}
                            title={r.enabled ? 'Pasife Al' : 'Aktif Et'}
                            className={`p-0.5 rounded shrink-0 ${
                              r.enabled ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1 mt-2 pt-1.5 border-t border-slate-100 text-[10px]">
                        <span className="inline-flex items-center gap-0.5 text-slate-500">
                          <Clock className="w-3 h-3" /> {r.timing}
                        </span>
                        <span className="font-semibold text-[#0056A4] truncate">
                          {r.targetRole}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Otomasyon Robotu / Tetikleyici"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Aşama</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as PipelineStageId)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
              >
                {STAGE_COLS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kural Tipi</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as 'trigger' | 'robot')}
                className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
              >
                <option value="robot">Otomasyon Robotu (Aksiyon)</option>
                <option value="trigger">Tetikleyici (Olay)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Kural Açıklaması</label>
            <input
              type="text"
              required
              placeholder="Örn: Sipariş 3 gün sevk edilmezse Lojistik Müdürüne uyarı gönder"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-300 rounded-md px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Zamanlama</label>
              <select
                value={timing}
                onChange={(e) => setTiming(e.target.value)}
                disabled={kind === 'trigger'}
                className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white disabled:bg-slate-50"
              >
                <option value="Hemen">Hemen</option>
                <option value="1 gün içinde">1 gün içinde</option>
                <option value="2 gün içinde">2 gün içinde</option>
                <option value="4 gün beklerse">4 gün beklerse</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Hedef Rol / Kişi</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3.5 py-2 rounded-md border border-slate-200 text-slate-600 font-medium"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-[#0B1F3A] text-white font-semibold hover:bg-[#143057]"
            >
              Kuralı Ekle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
