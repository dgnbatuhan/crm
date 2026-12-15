import React, { useMemo, useState } from 'react';
import { Package, Warehouse } from 'lucide-react';
import { useCRM } from '../../context/CRMContext';
import { Product } from '../../types/crm';
import { MIKRO_WAREHOUSES, DEFAULT_EXCHANGE_RATES, formatMoney } from '../../services/mikroErpAdapter';
import { AccessDeniedBanner, Modal, PageHeader } from '../ui/CorporateUI';
import { ModuleKpiStrip } from '../ui/ModuleKpiStrip';
import { FilterIdleState, PorkodFilterBar, PorkodFilterField } from '../ui/PorkodFilterBar';
import { exportToCsv } from '../../utils/exportCsv';

const DEFAULT_FILTERS: Record<string, string> = {
  sku: '',
  name: '',
  category: '',
  warehouse: '',
  stockStatus: '',
};

export const ProductsView: React.FC = () => {
  const {
    state,
    hasModulePerm,
    canViewDept,
    fieldAccess,
    formatAmount,
    searchPorkod,
    mikroLiveConnected,
    systemSettings,
  } = useCRM();

  const [selected, setSelected] = useState<Product | null>(null);

  const [draftFilters, setDraftFilters] = useState<Record<string, string>>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<Record<string, string> | null>(null);
  const [searching, setSearching] = useState(false);
  const [totalInDb, setTotalInDb] = useState<number | undefined>(undefined);
  const [searchWarning, setSearchWarning] = useState<string | null>(null);
  const [loadedCount, setLoadedCount] = useState(0);
  const [queryFilters, setQueryFilters] = useState<Record<string, string> | null>(null);
  const [liveResultIds, setLiveResultIds] = useState<Set<string> | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(state.products.map((p) => p.category).filter(Boolean))).sort(),
    [state.products]
  );

  const filterFields: PorkodFilterField[] = [
    { key: 'sku', label: 'Stok Kodu', type: 'text', placeholder: 'TSK...' },
    { key: 'name', label: 'Stok / Ürün Adı', type: 'text', placeholder: 'UPS, Akü, Regülatör...' },
    {
      key: 'category',
      label: 'Kategori / Grup',
      type: 'select',
      options: [
        { value: '', label: 'Tüm Kategoriler' },
        ...categories.map((c) => ({ value: c, label: c })),
      ],
    },
    {
      key: 'warehouse',
      label: 'Depo',
      type: 'select',
      options: [
        { value: '', label: 'Tüm Depolar' },
        ...MIKRO_WAREHOUSES.map((w) => ({ value: w, label: w })),
      ],
    },
    {
      key: 'stockStatus',
      label: 'Stok Durumu',
      type: 'select',
      options: [
        { value: '', label: 'Tümü' },
        { value: 'inStock', label: 'Stokta Var (> 0)' },
        { value: 'critical', label: 'Kritik Stok (1 - 6)' },
        { value: 'out', label: 'Stok Yok (0)' },
      ],
    },
  ];

  const handleSearch = async () => {
    setSearching(true);
    setSearchWarning(null);
    const f = { ...draftFilters };
    const res = await searchPorkod<Product>('products', f, 150);
    if (res.fromLive) {
      setTotalInDb(res.totalInDb);
      setLoadedCount(res.nextOffset);
      setQueryFilters(f);
      setLiveResultIds(new Set(res.items.map((product) => product.id)));
      if (f.warehouse && res.items.some((product) => product.porkodWarehouseDataAvailable === false)) {
        setSearchWarning('Porkod stok listesi toplam miktarı sağlıyor; depo bazlı dağılımı sağlamıyor. Depo filtresi yalnızca dağılımı bilinen kayıtları gösterebilir.');
      }
    } else {
      setTotalInDb(undefined);
      setLoadedCount(0);
      setQueryFilters(null);
      setLiveResultIds(null);
      if (res.message) setSearchWarning(`Yerel katalogdan filtrelendi (${res.message})`);
    }
    setAppliedFilters(f);
    setSearching(false);
  };

  const handleLoadMore = async () => {
    if (!queryFilters || loadingMore) return;
    setLoadingMore(true);
    const res = await searchPorkod<Product>('products', queryFilters, 150, loadedCount);
    if (res.fromLive) {
      setLoadedCount(res.nextOffset);
      setTotalInDb(res.totalInDb);
      setLiveResultIds((current) =>
        new Set([...(current ?? []), ...res.items.map((product) => product.id)])
      );
    } else if (res.message) {
      setSearchWarning(`Daha fazla ürün yüklenemedi: ${res.message}`);
    }
    setLoadingMore(false);
  };

  const handleReset = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(null);
    setTotalInDb(undefined);
    setLoadedCount(0);
    setQueryFilters(null);
    setLiveResultIds(null);
    setSearchWarning(null);
  };

  const filteredProducts = useMemo(() => {
    if (!appliedFilters) return [];
    const f = appliedFilters;
    const sourceProducts = liveResultIds
      ? state.products.filter((product) => liveResultIds.has(product.id))
      : state.products;
    return sourceProducts.filter((p) => {
      if (f.sku && !p.sku.toLowerCase().includes(f.sku.trim().toLowerCase())) return false;
      if (f.name && !p.name.toLowerCase().includes(f.name.trim().toLowerCase())) return false;
      if (f.category && p.category !== f.category) return false;
      if (f.warehouse) {
        if (p.porkodWarehouseDataAvailable === false) return false;
        const whQty = p.warehouseStock[f.warehouse as keyof typeof p.warehouseStock] ?? 0;
        if (whQty <= 0) return false;
      }
      if (f.stockStatus === 'inStock' && p.stockQty <= 0) return false;
      if (f.stockStatus === 'critical' && (p.stockQty <= 0 || p.stockQty > 6)) return false;
      if (f.stockStatus === 'out' && p.stockQty > 0) return false;
      return true;
    });
  }, [state.products, appliedFilters, liveResultIds]);

  if (!hasModulePerm('products').view) {
    return <AccessDeniedBanner moduleName="Ürün & Fiyat Kataloğu" />;
  }

  const priceAccess = fieldAccess('unitPrice');
  const costAccess = fieldAccess('costMargin');
  const discountAccess = fieldAccess('discount');

  return (
    <div>
      <PageHeader
        title="Ürün & Fiyat Kataloğu"
      />

      <ModuleKpiStrip
        items={[
          {
            label: 'Toplam Stok Kartı (SKU)',
            value: state.products.length,
            badge: `${categories.length} Kategori`,
            sublabel: 'Aktif kurumsal ürün kataloğu',
            accent: 'navy',
            icon: <Package className="w-4 h-4" />,
          },
          {
            label: 'Toplam Fiziksel Stok',
            value: `${state.products.reduce((s, p) => s + p.stockQty, 0)} Adet`,
            sublabel: `${MIKRO_WAREHOUSES.length} Mikro deposu toplamı`,
            accent: 'blue',
            icon: <Warehouse className="w-4 h-4" />,
          },
          {
            label: 'Kritik Stok (1 - 6 Adet)',
            value: state.products.filter((p) => p.stockQty > 0 && p.stockQty <= 6).length,
            badge: 'Takip',
            sublabel: 'Tedarik / üretim planlama uyarısı',
            accent: 'amber',
            icon: <Package className="w-4 h-4" />,
          },
          {
            label: 'Stok Yok (0 Adet)',
            value: state.products.filter((p) => p.stockQty <= 0).length,
            badge: 'Tükendi',
            sublabel: 'Siparişe bağlı tedarik gerektirenler',
            accent: 'red',
            icon: <Warehouse className="w-4 h-4" />,
          },
        ]}
      />

      <PorkodFilterBar
        title="Filtreleme — Depo & Stok Kartları"
        fields={filterFields}
        values={draftFilters}
        onChange={(k, v) => setDraftFilters((prev) => ({ ...prev, [k]: v }))}
        onSearch={() => void handleSearch()}
        onReset={handleReset}
        loading={searching}
        hasSearched={appliedFilters !== null}
        resultCount={filteredProducts.length}
        totalInDb={totalInDb}
        hasMore={loadedCount < (totalInDb ?? 0)}
        loadingMore={loadingMore}
        onLoadMore={() => void handleLoadMore()}
        porkodLive={mikroLiveConnected}
        sourceLabel="Canlı Stok Listesi"
        warningText={searchWarning}
        onExport={() =>
          exportToCsv(
            'tuncmatik_stok_katalogu',
            ['Stok Kodu', 'Ürün Adı', 'Marka', 'Kategori', 'Güç', 'Toplam Stok', 'Liste Fiyatı (TL)', 'KDV'],
            filteredProducts.map((p) => [
              p.sku,
              p.name,
              p.brand,
              p.category,
              p.powerRating,
              p.stockQty,
              priceAccess !== 'hidden' ? p.listPrice : '',
              p.porkodPolicyDataAvailable === false ? '' : p.vatRate,
            ])
          )
        }
      />

      {appliedFilters === null ? (
        <FilterIdleState
          title="Stok & Depo Kataloğu Sorgu Bekliyor"
          description="Büyük stok listesinin sayfayı kasmaması için ürünler otomatik yüklenmez. Stok kodu, ürün adı, kategori veya depo seçip Ara butonuna tıklayın."
          onSearch={() => void handleSearch()}
          loading={searching}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Mikro Stok Kodu</th>
                  <th className="py-3 px-4">Ürün Adı & Fiyat Listesi</th>
                  <th className="py-3 px-4">Depo Stok Dağılımı</th>
                  <th className="py-3 px-4 text-right">Toplam Stok</th>
                  {priceAccess !== 'hidden' && (
                    <th className="py-3 px-4 text-right">Liste Fiyatı ({state.displayCurrency})</th>
                  )}
                  {costAccess !== 'hidden' && (
                    <th className="py-3 px-4 text-right">Maliyet / Marj</th>
                  )}
                  {discountAccess !== 'hidden' && (
                    <th className="py-3 px-4 text-right">Maks. İskonto</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Seçili filtrelere uygun stok bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const marginPct =
                      p.listPrice > 0 ? Math.round(((p.listPrice - p.costPrice) / p.listPrice) * 100) : 0;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelected(p)}
                        className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0056A4]">{p.sku}</div>
                          <div className="text-[11px] text-slate-400">{p.powerRating}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 flex items-center gap-2">
                            <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {p.name}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {p.category} • <span className="text-slate-600">{p.priceListName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {p.porkodWarehouseDataAvailable === false ? (
                              <span className="text-[10px] text-slate-400">Depo dağılımı ERP sorgusunda yok</span>
                            ) : Object.entries(p.warehouseStock).map(([wh, qty]) => (
                              <span
                                key={wh}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium"
                              >
                                <Warehouse className="w-2.5 h-2.5 text-slate-400" />
                                {wh}: <strong>{qty}</strong>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded font-semibold ${
                              p.stockQty <= 6
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {p.stockQty} Adet
                          </span>
                        </td>
                        {priceAccess !== 'hidden' && (
                          <td className="py-3.5 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatAmount(p.listPrice)}
                          </td>
                        )}
                        {costAccess !== 'hidden' && (
                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                            {p.porkodCostDataAvailable === false ? (
                              <span className="text-slate-400">ERP verisi yok</span>
                            ) : (
                              <>
                                <div className="text-slate-700">{formatAmount(p.costPrice)}</div>
                                <div className="text-[11px] text-emerald-700 font-medium">
                                  %{marginPct} Marj
                                </div>
                              </>
                            )}
                          </td>
                        )}
                        {discountAccess !== 'hidden' && (
                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                            <span className="font-medium text-slate-700">
                              {p.porkodPolicyDataAvailable === false ? 'ERP verisi yok' : `%${p.maxDiscountPercent}`}
                            </span>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Detail, Multi-Currency Pricing & Warehouse Distribution Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.sku} — Stok & Fiyat Kartı` : ''}
        subtitle={selected ? `${selected.name} (${selected.brand})` : undefined}
        maxWidth="max-w-2xl"
      >
        {selected && (() => {
          const liveRates = {
            TRY: 1,
            USD: systemSettings.exchangeRates.USD || DEFAULT_EXCHANGE_RATES.USD,
            EUR: systemSettings.exchangeRates.EUR || DEFAULT_EXCHANGE_RATES.EUR,
            updatedAt: DEFAULT_EXCHANGE_RATES.updatedAt,
          };
          const marginPct =
            selected.listPrice > 0
              ? Math.round(((selected.listPrice - selected.costPrice) / selected.listPrice) * 100)
              : 0;
          const relatedQuotes = hasModulePerm('quotes').view
            ? state.quotes.filter((q) =>
                canViewDept(q.ownerDepartmentId) && q.items.some((it) => it.productId === selected.id)
              )
            : [];
          const relatedOrders = hasModulePerm('orders').view
            ? state.orders.filter((o) =>
                canViewDept(o.ownerDepartmentId) && o.items.some((it) => it.productId === selected.id)
              )
            : [];
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200 rounded-md p-3">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Kategori</span>
                  <strong className="text-slate-900">{selected.category}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Güç / Kapasite</span>
                  <strong className="text-slate-900">{selected.powerRating || '—'}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Standart Garanti</span>
                  <strong className="text-slate-900">
                    {selected.porkodPolicyDataAvailable === false ? 'ERP verisi yok' : `${selected.defaultWarrantyMonths} Ay`}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">KDV / Fiyat Listesi</span>
                  <strong className="text-slate-900">
                    {selected.porkodPolicyDataAvailable === false
                      ? `KDV ERP verisi yok • ${selected.priceListName}`
                      : `%${selected.vatRate} • ${selected.priceListName}`}
                  </strong>
                </div>
              </div>

              {priceAccess !== 'hidden' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                  <div className="border border-slate-200 rounded-md p-3 bg-white">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Liste Fiyatı (TL)</div>
                    <div className="text-base font-extrabold text-[#0B1F3A] mt-1">
                      {formatMoney(selected.listPrice, 'TRY', liveRates)}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-md p-3 bg-white">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Liste Fiyatı (USD)</div>
                    <div className="text-base font-extrabold text-[#0056A4] mt-1">
                      {formatMoney(selected.listPrice, 'USD', liveRates)}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-md p-3 bg-white">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Liste Fiyatı (EUR)</div>
                    <div className="text-base font-extrabold text-slate-800 mt-1">
                      {formatMoney(selected.listPrice, 'EUR', liveRates)}
                    </div>
                  </div>
                </div>
              )}

              {(costAccess !== 'hidden' || discountAccess !== 'hidden') && (
                <div className="flex flex-wrap items-center gap-4 bg-emerald-50/60 border border-emerald-200 rounded-md p-3 tabular-nums">
                  {costAccess !== 'hidden' && (
                    <>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Birim Maliyet</span>
                        <strong className="text-slate-900">
                          {selected.porkodCostDataAvailable === false ? 'ERP verisi yok' : formatAmount(selected.costPrice)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Brüt Kâr Marjı</span>
                        <strong className="text-emerald-700">
                          {selected.porkodCostDataAvailable === false ? 'ERP verisi yok' : `%${marginPct}`}
                        </strong>
                      </div>
                    </>
                  )}
                  {discountAccess !== 'hidden' && (
                    <div>
                      <span className="text-[10px] text-slate-500 block">Maks. İskonto Limiti</span>
                      <strong className="text-[#D9232E]">
                        {selected.porkodPolicyDataAvailable === false ? 'ERP verisi yok' : `%${selected.maxDiscountPercent}`}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    Mikro Depo Bazlı Stok Dağılımı
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    Toplam: {selected.stockQty} Adet
                  </span>
                </div>
                {selected.porkodWarehouseDataAvailable === false ? (
                  <div className="rounded border border-amber-200 bg-amber-50 p-3 text-amber-900">
                    Porkod sorgusu toplam stok miktarını sağlıyor; depo bazlı miktar dağılımını sağlamıyor.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MIKRO_WAREHOUSES.map((wh) => {
                      const qty = selected.warehouseStock[wh] ?? 0;
                      const pct =
                        selected.stockQty > 0 ? Math.min(100, Math.round((qty / selected.stockQty) * 100)) : 0;
                      return (
                        <div key={wh} className="border border-slate-200 rounded p-2.5 bg-white">
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="font-medium text-slate-700">{wh}</span>
                            <span className="font-bold tabular-nums text-slate-900">{qty} Adet</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0056A4] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div className="border border-slate-200 rounded p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                    Bu Ürünü İçeren Teklifler ({relatedQuotes.length})
                  </div>
                  {relatedQuotes.length === 0 ? (
                    <div className="text-slate-400">Kayıtlı teklif yok.</div>
                  ) : (
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {relatedQuotes.slice(0, 6).map((q) => (
                        <div key={q.id} className="flex justify-between text-[11px]">
                          <span className="font-mono font-semibold text-[#0056A4]">{q.quoteNo}</span>
                          <span className="text-slate-500">{q.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="border border-slate-200 rounded p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                    Bu Ürünü İçeren Siparişler ({relatedOrders.length})
                  </div>
                  {relatedOrders.length === 0 ? (
                    <div className="text-slate-400">Kayıtlı sipariş yok.</div>
                  ) : (
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {relatedOrders.slice(0, 6).map((o) => (
                        <div key={o.id} className="flex justify-between text-[11px]">
                          <span className="font-mono font-semibold text-[#0056A4]">{o.orderNo}</span>
                          <span className="text-slate-500">{o.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
