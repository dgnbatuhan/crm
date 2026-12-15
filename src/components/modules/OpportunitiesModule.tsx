import React, { useState } from 'react';
import { ArrowRight, FileCheck2, Plus, Target } from 'lucide-react';
import { useCRM } from '../../context/CRMContext';
import { Opportunity } from '../../types/crm';
import { AccessDeniedBanner, Modal, PageHeader, StatusBadge } from '../ui/CorporateUI';
import { CustomerLookup } from '../ui/SmartLookup';
import { EntityTimelineBox } from '../ui/EntityTimelineBox';
import { UserSelect } from '../ui/UserSelect';
import { ModuleKpiStrip } from '../ui/ModuleKpiStrip';
import { FilterIdleState, PorkodFilterBar, PorkodFilterField } from '../ui/PorkodFilterBar';
import { exportToCsv } from '../../utils/exportCsv';
import { DEFAULT_EXCHANGE_RATES } from '../../services/mikroErpAdapter';
import { getLastMonthDateRange } from '../../utils/dateRange';

const SECTORS = [
  'Hastane',
  'Eğitim',
  'İnşaat',
  'Otomotiv',
  'Makina',
  'Gıda',
  'Sigorta',
  'Bankacılık',
  'Market Zincirleri',
  'İlaç',
  'Bilişim',
  'Elektrik-Elektronik',
  'Tarım',
];

const VALUE_RANGES: Opportunity['valueRange'][] = [
  '5.000 - 10.000 USD',
  '10.000 - 25.000 USD',
  '25.000 - 50.000 USD',
  '50.000 - 100.000 USD',
  '100.000 USD +',
];

export const OpportunitiesModule: React.FC<{ onNavigateQuotes?: () => void }> = ({
  onNavigateQuotes,
}) => {
  const {
    state,
    activeUser,
    hasModulePerm,
    fieldAccess,
    formatAmount,
    addOpportunity,
    updateOpportunity,
    addQuote,
  } = useCRM();

  const perm = hasModulePerm('opportunities');
  const quotePerm = hasModulePerm('quotes');
  const priceAccess = fieldAccess('unitPrice');

  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [source, setSource] = useState<Opportunity['source'] | ''>('');
  const [sectorGroup, setSectorGroup] = useState('');
  const [valueRange, setValueRange] = useState<Opportunity['valueRange'] | ''>('');
  const [estimatedAmountTRY, setEstimatedAmountTRY] = useState<number>(0);
  const [ownerName, setOwnerName] = useState('');
  const [notes, setNotes] = useState('');

  const OPP_DEFAULT: Record<string, string> = {
    ...getLastMonthDateRange(),
    code: '',
    customer: '',
    sectorGroup: '',
    source: '',
    ownerName: '',
    status: '',
  };
  const OPP_FIELDS: PorkodFilterField[] = [
    { key: 'startDate', label: 'Başlangıç Tarihi', type: 'date' },
    { key: 'endDate', label: 'Bitiş Tarihi', type: 'date' },
    { key: 'code', label: 'Fırsat Kodu / Başlık', type: 'text', placeholder: 'FRS-2026...' },
    { key: 'customer', label: 'Cari Kodu / Unvan', type: 'text', placeholder: 'Firma adı...' },
    {
      key: 'sectorGroup',
      label: 'Sektör',
      type: 'select',
      options: [{ value: '', label: 'Tümü' }, ...SECTORS.map((s) => ({ value: s, label: s }))],
    },
    { key: 'source', label: 'Kaynak', type: 'text', placeholder: 'Saha Ziyareti...' },
    { key: 'ownerName', label: 'Sorumlu', type: 'text', placeholder: 'Personel...' },
    {
      key: 'status',
      label: 'Durum',
      type: 'select',
      options: [
        { value: '', label: 'Tümü' },
        { value: 'Açık', label: 'Açık' },
        { value: 'Teklife Çevrildi', label: 'Teklife Çevrildi' },
        { value: 'Kazanıldı', label: 'Kazanıldı' },
        { value: 'Kaybedildi', label: 'Kaybedildi' },
      ],
    },
  ];
  const [draftFilters, setDraftFilters] = useState<Record<string, string>>(OPP_DEFAULT);
  const [appliedFilters, setAppliedFilters] = useState<Record<string, string> | null>(null);

  const filteredOpps = appliedFilters
    ? state.opportunities.filter((opp) => {
      const cust = state.customers.find((c) => c.id === opp.customerId);
      if (appliedFilters.startDate && opp.createdAt < appliedFilters.startDate) return false;
      if (appliedFilters.endDate && opp.createdAt > appliedFilters.endDate) return false;
      if (appliedFilters.code) {
        const n = appliedFilters.code.trim().toLowerCase();
        if (
          !opp.code.toLowerCase().includes(n) &&
          !opp.title.toLowerCase().includes(n)
        )
          return false;
      }
      if (appliedFilters.customer) {
        const n = appliedFilters.customer.trim().toLowerCase();
        if (
          !(cust?.name || '').toLowerCase().includes(n) &&
          !(cust?.code || '').toLowerCase().includes(n)
        )
          return false;
      }
      if (appliedFilters.sectorGroup && opp.sectorGroup !== appliedFilters.sectorGroup)
        return false;
      if (
        appliedFilters.source &&
        !opp.source.toLowerCase().includes(appliedFilters.source.trim().toLowerCase())
      )
        return false;
      if (
        appliedFilters.ownerName &&
        !opp.ownerName.toLowerCase().includes(appliedFilters.ownerName.trim().toLowerCase())
      )
        return false;
      if (appliedFilters.status && opp.status !== appliedFilters.status) return false;
      return true;
    })
    : [];

  if (!perm.view) {
    return <AccessDeniedBanner moduleName="Fırsatlar" />;
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !customerId || !sectorGroup || !source || !valueRange) {
      window.alert('Lütfen Fırsat Başlığı, Cari, Sektör Grubu, Fırsat Kaynağı ve Değer Aralığı alanlarını eksiksiz doldurunuz.');
      return;
    }
    const seq = 101 + state.opportunities.length;
    addOpportunity({
      id: `opp-${Date.now()}`,
      code: `FRS-2026-${seq}`,
      title: title.trim(),
      customerId,
      source,
      sectorGroup,
      valueRange,
      estimatedAmountTRY: Number(estimatedAmountTRY) || 0,
      ownerName: ownerName || activeUser.name,
      projectCode: `PRJ-2026-${seq}`,
      status: 'Açık',
      createdAt: new Date().toISOString().slice(0, 10),
      notes: notes.trim(),
    });
    setTitle('');
    setCustomerId('');
    setSectorGroup('');
    setSource('');
    setValueRange('');
    setOwnerName('');
    setEstimatedAmountTRY(0);
    setNotes('');
    setCreateOpen(false);
  };

  const handleConvertToQuote = async (opp: Opportunity) => {
    if (!quotePerm.create) return;
    const cust = state.customers.find((c) => c.id === opp.customerId);
    const defaultProd = state.products[0];
    if (!cust || !defaultProd) return;

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 15);
    const created = await addQuote({
      id: `qt-${Date.now()}`,
      quoteNo: `TKL2026-0${86 + state.quotes.length}`,
      revisionNo: 1,
      customerId: cust.id,
      shippingAddressId: cust.addresses[0]?.id ?? '',
      ownerDepartmentId: 'dept-sales',
      salesRepCode: activeUser.salesRepCode ?? 'CP.0106',
      responsibilityCenter: cust.responsibilityCenter,
      projectCode: opp.projectCode,
      currency: 'USD',
      exchangeRate: DEFAULT_EXCHANGE_RATES.USD,
      deliveryType: 'TEKNİK SERVİS İLE',
      paymentPlanDays: 30,
      issueDate: new Date().toISOString().slice(0, 10),
      validUntil: validUntil.toISOString().slice(0, 10),
      status: 'Hazırlanıyor',
      items: [
        {
          id: `qli-${Date.now()}`,
          lineType: 'Stok',
          productId: defaultProd.id,
          quantity: 1,
          currency: 'USD',
          exchangeRate: DEFAULT_EXCHANGE_RATES.USD,
          unitPrice: defaultProd.listPrice / DEFAULT_EXCHANGE_RATES.USD,
          discountPercent: 5,
          discount2Percent: 0,
          vatRate: defaultProd.vatRate,
          serialNumbers: [],
        },
      ],
      notes: `${opp.code} fırsatından dönüştürüldü: ${opp.title}`,
    });
    updateOpportunity({ ...opp, status: 'Teklife Çevrildi' });
    if (created.porkodWriteError) {
      window.alert(`Teklif yerel oluşturuldu, ancak Porkod yazım uyarısı: ${created.porkodWriteError}`);
    }
    onNavigateQuotes?.();
  };

  return (
    <div>
      <PageHeader
        title="Fırsatlar Yönetimi"
        actions={
          perm.create && (
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#143057]"
            >
              <Plus className="w-4 h-4" />
              Yeni Fırsat Ekle
            </button>
          )
        }
      />

      <ModuleKpiStrip
        items={[
          {
            label: 'Toplam B2B Fırsat',
            value: state.opportunities.length,
            badge: `${state.opportunities.filter((o) => o.status === 'Açık').length} Açık`,
            sublabel: `${state.opportunities.filter((o) => o.status === 'Kazanıldı').length} Kazanıldı`,
            accent: 'navy',
            icon: <Target className="w-4 h-4" />,
          },
          {
            label: 'Teklife Dönüşüm Oranı',
            value: `%${state.opportunities.length > 0
              ? Math.round(
                (state.opportunities.filter(
                  (o) => o.status === 'Teklife Çevrildi' || o.status === 'Kazanıldı'
                ).length /
                  state.opportunities.length) *
                100
              )
              : 0
              }`,
            badge: `${state.opportunities.filter((o) => o.status === 'Teklife Çevrildi').length} Teklifte`,
            sublabel: 'Fırsat → Verilen Teklif dönüşümü',
            accent: 'emerald',
            icon: <FileCheck2 className="w-4 h-4" />,
          },
          ...(priceAccess !== 'hidden'
            ? [
              {
                label: `Aktif Pipeline (${state.displayCurrency})`,
                value: formatAmount(
                  state.opportunities
                    .filter((o) => o.status !== 'Kaybedildi')
                    .reduce((s, o) => s + o.estimatedAmountTRY, 0)
                ),
                sublabel: 'Açık & teklif aşamasındaki tahmini hacim',
                accent: 'blue' as const,
                icon: <ArrowRight className="w-4 h-4" />,
              },
            ]
            : []),
        ]}
      />

      <PorkodFilterBar
        title="Filtreleme — Fırsatlar"
        fields={OPP_FIELDS}
        values={draftFilters}
        onChange={(k, v) => setDraftFilters((prev) => ({ ...prev, [k]: v }))}
        onSearch={() => setAppliedFilters({ ...draftFilters })}
        onReset={() => {
          setDraftFilters(OPP_DEFAULT);
          setAppliedFilters(null);
        }}
        hasSearched={appliedFilters !== null}
        resultCount={filteredOpps.length}
        onExport={() =>
          exportToCsv(
            'tuncmatik_firsatlar',
            ['Kod', 'Başlık', 'Cari', 'Sektör', 'Kaynak', 'Sorumlu', 'Tahmini Tutar (TL)', 'Durum'],
            filteredOpps.map((o) => [
              o.code,
              o.title,
              state.customers.find((c) => c.id === o.customerId)?.name ?? '',
              o.sectorGroup,
              o.source,
              o.ownerName,
              priceAccess !== 'hidden' ? o.estimatedAmountTRY : '',
              o.status,
            ])
          )
        }
      />

      {appliedFilters === null ? (
        <FilterIdleState
          title="Fırsat Listesi Sorgu Bekliyor"
          description="Sektör, cari, tarih veya durum filtresini seçip Ara butonuna tıklayın."
          onSearch={() => setAppliedFilters({ ...draftFilters })}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Fırsat Kodu</th>
                  <th className="py-3 px-4">Başlık & Cari</th>
                  <th className="py-3 px-4">Sektör / Kaynak</th>
                  {priceAccess !== 'hidden' && (
                    <th className="py-3 px-4 text-right">Değer Aralığı / Tahmini</th>
                  )}
                  <th className="py-3 px-4">Sorumlu</th>
                  <th className="py-3 px-4">Durum</th>
                  <th className="py-3 px-4 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOpps.map((opp) => {
                  const cust = state.customers.find((c) => c.id === opp.customerId);
                  return (
                    <tr
                      key={opp.id}
                      onClick={() => setSelected(opp)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#0056A4] whitespace-nowrap">
                        {opp.code}
                        <div className="text-[10px] text-slate-400">{opp.createdAt}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-[#D9232E]" />
                          {opp.title}
                        </div>
                        <div className="text-[11px] text-slate-500">{cust?.name}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {opp.sectorGroup}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5">{opp.source}</div>
                      </td>
                      {priceAccess !== 'hidden' && (
                        <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatAmount(opp.estimatedAmountTRY)}
                          </div>
                          <div className="text-[10px] text-slate-500">{opp.valueRange}</div>
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {opp.ownerName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={opp.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(opp);
                          }}
                          className="text-xs font-semibold text-[#0056A4] hover:underline"
                        >
                          Detay
                        </button>
                        {opp.status === 'Açık' && quotePerm.create && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleConvertToQuote(opp);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                          >
                            <FileCheck2 className="w-3 h-3" />
                            Teklife Çevir
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredOpps.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Filtre kriterine uygun fırsat kaydı bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Opportunity Detail & Edit Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.code} — Fırsat Kartı & Düzenleme` : ''}
        subtitle={
          selected ? state.customers.find((c) => c.id === selected.customerId)?.name : undefined
        }
        maxWidth="max-w-2xl"
      >
        {selected && (() => {
          const cust = state.customers.find((c) => c.id === selected.customerId);
          const patchOpp = (patch: Partial<Opportunity>) => {
            if (!perm.edit) return;
            const updated = { ...selected, ...patch };
            updateOpportunity(updated);
            setSelected(updated);
          };
          return (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-md p-3">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#D9232E]" />
                  <StatusBadge status={selected.status} />
                </div>
                {perm.edit && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(['Açık', 'Teklife Çevrildi', 'Kazanıldı', 'Kaybedildi'] as Opportunity['status'][]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => patchOpp({ status: st })}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium border ${selected.status === st
                            ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              {cust && (
                <div className="p-3 rounded-md border border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{cust.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Kod: <span className="font-mono">{cust.code}</span> • VKN:{' '}
                      <span className="font-mono">{cust.taxNumber}</span> • {cust.phone}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0056A4] font-semibold text-[10px]">
                    {cust.customerGroup}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Fırsat Başlığı
                </label>
                <input
                  type="text"
                  disabled={!perm.edit}
                  value={selected.title}
                  onChange={(e) => patchOpp({ title: e.target.value })}
                  className="w-full border border-slate-300 rounded px-3 py-1.5 bg-white disabled:bg-slate-50 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Sektör Grubu
                  </label>
                  <select
                    disabled={!perm.edit}
                    value={selected.sectorGroup}
                    onChange={(e) => patchOpp({ sectorGroup: e.target.value })}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white disabled:bg-slate-50"
                  >
                    {SECTORS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Fırsat Kaynağı
                  </label>
                  <select
                    disabled={!perm.edit}
                    value={selected.source}
                    onChange={(e) => patchOpp({ source: e.target.value as Opportunity['source'] })}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white disabled:bg-slate-50"
                  >
                    {(
                      [
                        'Web / Portal',
                        'Saha Ziyareti',
                        'Bayi Yönlendirme',
                        'Mevcut Müşteri',
                        'İhale / Kurumsal',
                      ] as Opportunity['source'][]
                    ).map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Sorumlu Personel
                  </label>
                  <UserSelect
                    disabled={!perm.edit}
                    value={selected.ownerName}
                    onChange={(val) => patchOpp({ ownerName: val })}
                    preferredDeptIds={['dept-sales', 'dept-exec']}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    USD Değer Aralığı
                  </label>
                  <select
                    disabled={!perm.edit}
                    value={selected.valueRange}
                    onChange={(e) =>
                      patchOpp({ valueRange: e.target.value as Opportunity['valueRange'] })
                    }
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white disabled:bg-slate-50"
                  >
                    {VALUE_RANGES.map((vr) => (
                      <option key={vr} value={vr}>
                        {vr}
                      </option>
                    ))}
                  </select>
                </div>
                {priceAccess !== 'hidden' && (
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Tahmini Tutar (TL)
                    </label>
                    <input
                      type="number"
                      disabled={!perm.edit || priceAccess !== 'edit'}
                      value={selected.estimatedAmountTRY}
                      onChange={(e) =>
                        patchOpp({ estimatedAmountTRY: Number(e.target.value) || 0 })
                      }
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white disabled:bg-slate-50 font-mono"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Proje Kodu
                  </label>
                  <input
                    type="text"
                    disabled={!perm.edit}
                    value={selected.projectCode}
                    onChange={(e) => patchOpp({ projectCode: e.target.value })}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white disabled:bg-slate-50 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Fırsat & Görüşme Notları
                </label>
                <textarea
                  rows={3}
                  disabled={!perm.edit}
                  value={selected.notes}
                  onChange={(e) => patchOpp({ notes: e.target.value })}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white disabled:bg-slate-50"
                />
              </div>

              <EntityTimelineBox entityId={selected.id} readOnly={!perm.edit} />

              {selected.status === 'Açık' && quotePerm.create && (
                <div className="pt-3 border-t border-slate-200 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selected;
                      setSelected(null);
                      void handleConvertToQuote(target);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  >
                    <FileCheck2 className="w-4 h-4" />
                    Verilen Teklife Dönüştür
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni B2B Fırsat Oluştur"
        subtitle="Sektör grubu ve USD değer aralığı ile yeni kurumsal fırsat kaydı açın"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Fırsat Başlığı *</label>
            <input
              type="text"
              required
              placeholder="Örn: Yeni Veri Merkezi 60 kVA Modüler UPS Projesi"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-300 rounded-md px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Cari (En az 3 harf yazın veya tablo ikonundan seçin)
            </label>
            <CustomerLookup
              customers={state.customers}
              value={customerId}
              onChange={setCustomerId}
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Sorumlu Personel</label>
            <UserSelect
              value={ownerName}
              onChange={setOwnerName}
              preferredDeptIds={['dept-sales', 'dept-exec']}
              className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Sektör Grubu (13 Sektör) *</label>
              <select
                required
                value={sectorGroup}
                onChange={(e) => setSectorGroup(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
              >
                <option value="">Seçiniz...</option>
                {SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Fırsat Kaynağı *</label>
              <select
                required
                value={source}
                onChange={(e) => setSource(e.target.value as Opportunity['source'] | '')}
                className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
              >
                <option value="">Seçiniz...</option>
                <option value="Saha Ziyareti">Saha Ziyareti</option>
                <option value="Web / Portal">Web / Portal</option>
                <option value="Bayi Yönlendirme">Bayi Yönlendirme</option>
                <option value="Mevcut Müşteri">Mevcut Müşteri</option>
                <option value="İhale / Kurumsal">İhale / Kurumsal</option>
              </select>
            </div>
          </div>
          {priceAccess !== 'hidden' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Değer Aralığı (USD) *</label>
                <select
                  required
                  value={valueRange}
                  onChange={(e) => setValueRange(e.target.value as Opportunity['valueRange'] | '')}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  <option value="">Seçiniz...</option>
                  {VALUE_RANGES.map((vr) => (
                    <option key={vr} value={vr}>
                      {vr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Tahmini Bütçe (TL)</label>
                <input
                  type="number"
                  value={estimatedAmountTRY}
                  onChange={(e) => setEstimatedAmountTRY(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-md px-3 py-2"
                />
              </div>
            </div>
          )}
          <div>
            <label className="block font-medium text-slate-700 mb-1">Notlar</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-slate-300 rounded-md px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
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
              Fırsatı Kaydet
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
