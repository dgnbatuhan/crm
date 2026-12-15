import React, { useState } from 'react';
import { Download, Plus, RotateCcw, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import { useOrg } from '../../context/OrgContext';
import { LOOKUP_CATEGORIES } from '../../data/seedOrgData';
import { LookupCategoryKey } from '../../types/org';

export const DynamicSettingsPanel: React.FC = () => {
  const {
    state,
    addLookupOption,
    updateLookupOption,
    deleteLookupOption,
    exportStateJson,
    importStateJson,
    resetToDefaults,
  } = useOrg();

  const [selectedCategory, setSelectedCategory] = useState<LookupCategoryKey>('groupTypes');
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentMeta = LOOKUP_CATEGORIES.find((c) => c.key === selectedCategory)!;
  const options = state.lookups[selectedCategory];

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    addLookupOption(selectedCategory, {
      code: (newCode.trim() || newLabel.trim().slice(0, 4)).toUpperCase(),
      label: newLabel.trim(),
      active: true,
    });
    setNewCode('');
    setNewLabel('');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportStateJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crm2-organizasyon-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    if (!importText.trim()) return;
    const res = importStateJson(importText);
    if (res.ok) {
      setFeedback('JSON yapılandırması başarıyla içe aktarıldı.');
      setImportText('');
    } else {
      setFeedback(`Hata: ${res.error}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Ayarlar & Dinamik Selectbox Tanımları</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Buradan eklediğiniz veya düzenlediğiniz tüm seçenekler sistemdeki ilgili selectbox alanlarına anında yansır.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            JSON Dışa Aktar
          </button>
          <button
            onClick={resetToDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-600 hover:bg-red-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Varsayılana Dön
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Category Selector */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-3 space-y-1.5">
          {LOOKUP_CATEGORIES.map((cat) => {
            const isSelected = cat.key === selectedCategory;
            const count = state.lookups[cat.key].length;
            return (
              <button
                key={cat.key}
                onClick={() => setSelectedCategory(cat.key)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-bold">
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span>{cat.title}</span>
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                      isSelected ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </div>
                <div
                  className={`text-[11px] mt-1 ${
                    isSelected ? 'text-blue-200' : 'text-slate-500'
                  }`}
                >
                  {cat.description}
                </div>
              </button>
            );
          })}
        </div>

        {/* Options Editor */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{currentMeta.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{currentMeta.description}</p>
            </div>

            <form onSubmit={handleAddOption} className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Kod (Örn: EKIP)"
                className="w-28 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
              />
              <input
                required
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Yeni seçenek adı..."
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0056A4] text-white hover:bg-[#004482]"
              >
                <Plus className="w-3.5 h-3.5" />
                Ekle
              </button>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {options.map((opt) => (
                <div
                  key={opt.id}
                  className="flex items-center gap-2.5 px-3 py-2.5 bg-white hover:bg-slate-50 text-xs"
                >
                  <input
                    value={opt.code}
                    onChange={(e) =>
                      updateLookupOption(selectedCategory, {
                        ...opt,
                        code: e.target.value.toUpperCase().slice(0, 10),
                      })
                    }
                    className="w-20 px-2 py-1 font-mono text-[11px] font-semibold border border-slate-200 rounded bg-slate-50"
                  />
                  <input
                    value={opt.label}
                    onChange={(e) =>
                      updateLookupOption(selectedCategory, { ...opt, label: e.target.value })
                    }
                    className="flex-1 px-2.5 py-1 text-xs border border-slate-200 rounded"
                  />
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={opt.active}
                      onChange={(e) =>
                        updateLookupOption(selectedCategory, { ...opt, active: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    <span>Aktif</span>
                  </label>
                  <button
                    onClick={() => deleteLookupOption(selectedCategory, opt.id)}
                    className="p-1.5 rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* JSON Import Box */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Upload className="w-3.5 h-3.5 text-[#0056A4]" />
              <span>JSON Yapılandırması İçe Aktar</span>
            </div>
            <textarea
              rows={3}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Daha önce dışa aktardığınız CRM2 JSON içeriğini buraya yapıştırıp içe aktarabilirsiniz..."
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
            />
            <button
              type="button"
              onClick={handleImport}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900"
            >
              JSON İçeriğini Yükle
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
