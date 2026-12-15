import React, { useState } from 'react';
import { BookOpen, Package, RotateCcw, Search } from 'lucide-react';
import { useCRM } from '../../context/CRMContext';
import { MIKRO_WAREHOUSES } from '../../services/mikroErpAdapter';
import { AccessDeniedBanner, PageHeader } from '../ui/CorporateUI';
import { FilterIdleState } from '../ui/PorkodFilterBar';
import { CustomerLookup, ProductLookup } from '../ui/SmartLookup';
import { exportToCsv } from '../../utils/exportCsv';
import { getLastMonthDateRange } from '../../utils/dateRange';

export const LedgersModule: React.FC = () => {
  const { state, hasModulePerm, fieldAccess, formatAmount, canViewDept } = useCRM();
  const perm = hasModulePerm('ledgers');
  const finAccess = fieldAccess('customerFinancials');
  const visibleCustomers = state.customers.filter((customer) => canViewDept(customer.ownerDepartmentId));
  const visibleCustomerIds = new Set(visibleCustomers.map((customer) => customer.id));
  const visibleProducts = hasModulePerm('products').view ? state.products : [];

  const [tab, setTab] = useState<'cari' | 'stok'>('cari');
  const [customerId, setCustomerId] = useState(visibleCustomers[0]?.id ?? '');
  const [initialDateRange] = useState(getLastMonthDateRange);
  const [cariStart, setCariStart] = useState(initialDateRange.startDate);
  const [cariEnd, setCariEnd] = useState(initialDateRange.endDate);
  const [cariDocNo, setCariDocNo] = useState('');
  const [cariApplied, setCariApplied] = useState<{
    customerId: string;
    startDate: string;
    endDate: string;
    docNo: string;
  } | null>(null);

  const [productId, setProductId] = useState(visibleProducts[0]?.id ?? '');
  const [stokStart, setStokStart] = useState(initialDateRange.startDate);
  const [stokEnd, setStokEnd] = useState(initialDateRange.endDate);
  const [stokWarehouse, setStokWarehouse] = useState('');
  const [stokApplied, setStokApplied] = useState<{
    productId: string;
    startDate: string;
    endDate: string;
    warehouse: string;
  } | null>(null);

  if (!perm.view) {
    return <AccessDeniedBanner moduleName="Cari & Stok Föyleri" />;
  }

  const custInvoices = cariApplied
    ? state.invoices.filter((i) => {
        if (!canViewDept(i.ownerDepartmentId) || !visibleCustomerIds.has(i.customerId)) return false;
        if (cariApplied.customerId && i.customerId !== cariApplied.customerId) return false;
        if (cariApplied.startDate && i.issueDate < cariApplied.startDate) return false;
        if (cariApplied.endDate && i.issueDate > cariApplied.endDate) return false;
        if (
          cariApplied.docNo &&
          !i.invoiceNo.toLowerCase().includes(cariApplied.docNo.trim().toLowerCase()) &&
          !i.sourceRef.toLowerCase().includes(cariApplied.docNo.trim().toLowerCase())
        )
          return false;
        return true;
      })
    : [];

  const prodTransfers = stokApplied
    ? state.warehouseTransfers.filter((t) => {
        if (!hasModulePerm('warehouseTransfer').view) return false;
        if (stokApplied.productId && t.productId !== stokApplied.productId) return false;
        if (stokApplied.startDate && t.date < stokApplied.startDate) return false;
        if (stokApplied.endDate && t.date > stokApplied.endDate) return false;
        if (
          stokApplied.warehouse &&
          t.sourceWarehouse !== stokApplied.warehouse &&
          t.targetWarehouse !== stokApplied.warehouse
        )
          return false;
        return true;
      })
    : [];

  const prodShipments = stokApplied
    ? state.shipments.filter((s) => {
        if (!hasModulePerm('shipment').view || !canViewDept(s.ownerDepartmentId)) return false;
        if (stokApplied.productId && !s.items.some((it) => it.productId === stokApplied.productId))
          return false;
        if (stokApplied.startDate && s.dispatchDate < stokApplied.startDate) return false;
        if (stokApplied.endDate && s.dispatchDate > stokApplied.endDate) return false;
        if (stokApplied.warehouse && s.sourceWarehouse !== stokApplied.warehouse) return false;
        return true;
      })
    : [];

  const runCariSearch = () =>
    setCariApplied({ customerId, startDate: cariStart, endDate: cariEnd, docNo: cariDocNo });

  const runStokSearch = () =>
    setStokApplied({
      productId,
      startDate: stokStart,
      endDate: stokEnd,
      warehouse: stokWarehouse,
    });

  return (
    <div>
      <PageHeader
        title="Cari Föy & Stok Föy"
      />

      <div className="flex border-b border-slate-200 mb-5 gap-1">
        {finAccess !== 'hidden' && (
          <button
            onClick={() => setTab('cari')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 ${
              tab === 'cari'
                ? 'border-[#0056A4] text-[#0056A4]'
                : 'border-transparent text-slate-500'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Cari Föy (Ekstre)
          </button>
        )}
        <button
          onClick={() => setTab('stok')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 ${
            tab === 'stok' || finAccess === 'hidden'
              ? 'border-[#0056A4] text-[#0056A4]'
              : 'border-transparent text-slate-500'
          }`}
        >
          <Package className="w-4 h-4" />
          Stok Föy (Depo Hareketleri)
        </button>
      </div>

      {tab === 'cari' && finAccess !== 'hidden' ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runCariSearch();
            }}
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Cari Hesap
                </label>
                <CustomerLookup
                  customers={visibleCustomers}
                  value={customerId}
                  onChange={setCustomerId}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Başlangıç Tarihi
                </label>
                <input
                  type="date"
                  value={cariStart}
                  onChange={(e) => setCariStart(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Bitiş Tarihi
                </label>
                <input
                  type="date"
                  value={cariEnd}
                  onChange={(e) => setCariEnd(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Evrak / Referans No
                </label>
                <input
                  type="text"
                  value={cariDocNo}
                  onChange={(e) => setCariDocNo(e.target.value)}
                  placeholder="TME / SVK..."
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={!cariApplied || custInvoices.length === 0}
                onClick={() =>
                  exportToCsv(
                    'cari_ekstre',
                    ['Tarih', 'Evrak No', 'Hareket Tipi', 'Borç', 'Tahsilat', 'Bakiye'],
                    custInvoices.map((invoice) => [
                      invoice.issueDate,
                      invoice.invoiceNo,
                      invoice.invoiceType,
                      invoice.grandTotal,
                      invoice.paidAmount,
                      invoice.grandTotal - invoice.paidAmount,
                    ]),
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                Ekstreyi CSV İndir
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCariDocNo('');
                    setCariApplied(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Temizle
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#0056A4] text-white font-semibold hover:bg-[#004485]"
                >
                  <Search className="w-3.5 h-3.5" />
                  Ara
                </button>
              </div>
            </div>
          </form>

          {cariApplied === null ? (
            <FilterIdleState
              title="Cari Föy Sorgu Bekliyor"
              description="Cari hesap ve tarih aralığını seçip Ara butonuna tıklayarak ekstre hareketlerini getirin."
              onSearch={runCariSearch}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-semibold">
                    <th className="py-3 px-4">Tarih</th>
                    <th className="py-3 px-4">Evrak No</th>
                    <th className="py-3 px-4">Hareket Tipi</th>
                    <th className="py-3 px-4 text-right">Borç</th>
                    <th className="py-3 px-4 text-right">Alacak (Tahsilat)</th>
                    <th className="py-3 px-4 text-right">Bakiye</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {custInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">{inv.issueDate}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#0056A4]">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-3 px-4">
                        {inv.invoiceType} ({inv.sourceRef})
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-900">
                        {formatAmount(inv.grandTotal)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                        {formatAmount(inv.paidAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {formatAmount(inv.grandTotal - inv.paidAmount)}
                      </td>
                    </tr>
                  ))}
                  {custInvoices.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Seçili kriterlere uygun fatura / hesap hareketi bulunmuyor.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runStokSearch();
            }}
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Stok / Ürün
                </label>
                <ProductLookup
                  products={visibleProducts}
                  value={productId}
                  onChange={setProductId}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Başlangıç Tarihi
                </label>
                <input
                  type="date"
                  value={stokStart}
                  onChange={(e) => setStokStart(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Bitiş Tarihi
                </label>
                <input
                  type="date"
                  value={stokEnd}
                  onChange={(e) => setStokEnd(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                  Depo
                </label>
                <select
                  value={stokWarehouse}
                  onChange={(e) => setStokWarehouse(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
                >
                  <option value="">Tüm Depolar</option>
                  {MIKRO_WAREHOUSES.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setStokWarehouse('');
                  setStokApplied(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Temizle
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#0056A4] text-white font-semibold hover:bg-[#004485]"
              >
                <Search className="w-3.5 h-3.5" />
                Ara
              </button>
            </div>
          </form>

          {stokApplied === null ? (
            <FilterIdleState
              title="Stok Föy Sorgu Bekliyor"
              description="Stok kartı, depo ve tarih aralığını seçip Ara butonuna tıklayarak depo hareketlerini getirin."
              onSearch={runStokSearch}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-semibold">
                    <th className="py-3 px-4">Tarih</th>
                    <th className="py-3 px-4">Belge No</th>
                    <th className="py-3 px-4">Hareket Türü</th>
                    <th className="py-3 px-4">Depo / Yön</th>
                    <th className="py-3 px-4 text-right">Miktar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {prodTransfers.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-3 px-4">{tr.date}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#0056A4]">
                        {tr.transferNo}
                      </td>
                      <td className="py-3 px-4">Depolar Arası Sevk</td>
                      <td className="py-3 px-4">
                        {tr.sourceWarehouse} → {tr.targetWarehouse}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold">{tr.quantity} Adet</td>
                    </tr>
                  ))}
                  {prodShipments.map((sh) => {
                    const qty = sh.items
                      .filter((i) => !stokApplied.productId || i.productId === stokApplied.productId)
                      .reduce((s, i) => s + i.quantity, 0);
                    return (
                      <tr key={sh.id}>
                        <td className="py-3 px-4">{sh.dispatchDate}</td>
                        <td className="py-3 px-4 font-mono font-semibold text-[#0056A4]">
                          {sh.waybillNo}
                        </td>
                        <td className="py-3 px-4">Satış Sevkiyatı ({sh.shipmentNo})</td>
                        <td className="py-3 px-4">{sh.sourceWarehouse} → Müşteri</td>
                        <td className="py-3 px-4 text-right font-semibold text-red-600">
                          -{qty} Adet
                        </td>
                      </tr>
                    );
                  })}
                  {prodTransfers.length === 0 && prodShipments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Seçili kriterlere uygun depo veya sevkiyat hareketi bulunmuyor.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
