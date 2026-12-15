import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AuditLogEntry,
  AutomationRule,
  CRMState,
  CustomProcessItem,
  CustomStage,
  Department,
  DeviceRecord,
  FieldAccess,
  FieldKey,
  Invoice,
  MaintenanceQuote,
  ModuleId,
  ModulePermission,
  Opportunity,
  OrderLineItem,
  PorkodSelectOption,
  PreparationForm,
  Role,
  SalesOrder,
  SalesQuote,
  ShipmentRecord,
  StartupForm,
  SystemSettings,
  TimelineEntry,
  User,
  WarehouseTransfer,
} from '../types/crm';
import { INITIAL_STATE } from '../data/seedData';
import {
  canViewDepartmentRecord,
  getFieldAccess,
  getModulePermission,
  getVisibleDepartmentIds,
} from '../utils/permissions';
import {
  CurrencyCode,
  DEFAULT_EXCHANGE_RATES,
  formatMoney,
  MIKRO_COMPANIES,
  MikroCompany,
} from '../services/mikroErpAdapter';
import { calcLineTotals } from '../utils/permissions';
import { getPreparationTeamMembers } from '../utils/preparationWorkflow';

const STORAGE_KEY = 'tuncmatik_crm_demo_v10';

interface CRMContextValue {
  state: CRMState;
  activeUser: User;
  activeRole: Role | undefined;
  activeDepartment: Department | undefined;
  activeCompany: MikroCompany;
  visibleDepartmentIds: Set<string>;
  setActiveUser: (userId: string) => void;
  setActiveRole: (roleId?: string) => void;
  setActiveCompany: (companyId: string) => void;
  setDisplayCurrency: (currency: CurrencyCode) => void;
  syncWithMikro: () => Promise<{ ok: boolean; message: string }>;
  searchPorkod: <T = unknown>(
    entity: 'quotes' | 'orders' | 'customers' | 'addresses' | 'products' | 'startups',
    filters: Record<string, string | undefined>,
    limit?: number,
    offset?: number
  ) => Promise<{
    ok: boolean;
    items: T[];
    totalInDb: number;
    nextOffset: number;
    fromLive: boolean;
    message?: string;
  }>;
  getPorkodDocumentOptions: (document: 'quote' | 'order') => Promise<{
    ok: boolean;
    deliveryTypes: PorkodSelectOption[];
    salesReps: PorkodSelectOption[];
    message?: string;
  }>;
  mikroLiveConnected: boolean;
  mikroStatusText: string;
  updatePorkodCookie: (cookie: string) => Promise<{ ok: boolean; message: string }>;
  formatAmount: (amountTRY: number) => string;
  resetDemoData: () => void;
  hasModulePerm: (moduleId: ModuleId) => ModulePermission;
  fieldAccess: (field: FieldKey) => FieldAccess;
  canViewDept: (departmentId: string) => boolean;

  // Master Data & Porkod Parity Modules
  addCustomer: (customer: CRMState['customers'][number]) => void;
  updateCustomer: (customer: CRMState['customers'][number]) => void;
  addOpportunity: (opp: Opportunity) => void;
  updateOpportunity: (opp: Opportunity) => void;
  addDevice: (device: DeviceRecord) => void;
  updateDevice: (device: DeviceRecord) => void;
  addWarehouseTransfer: (transfer: WarehouseTransfer) => void;

  // Commercial (Porkod / Mikro ERP): Quotes & Orders
  addQuote: (quote: SalesQuote, skipPersist?: boolean) => Promise<SalesQuote>;
  updateQuote: (quote: SalesQuote) => Promise<SalesQuote>;
  addOrder: (order: SalesOrder, skipPersist?: boolean) => Promise<SalesOrder>;
  updateOrder: (order: SalesOrder) => Promise<SalesOrder>;
  decideApproval: (
    kind: 'quote' | 'order',
    id: string,
    decision: 'approve' | 'reject',
    reason: string
  ) => Promise<{ ok: boolean; message: string }>;
  deleteQuote: (id: string) => Promise<{ ok: boolean; message: string }>;
  deleteOrder: (id: string) => Promise<{ ok: boolean; message: string }>;
  callPorkodAction: (
    kind: 'quote' | 'order',
    action: 'approve' | 'cancel' | 'delete' | 'revise' | 'rollback' | 'delete-line',
    payload: Record<string, unknown>
  ) => Promise<{
    ok: boolean;
    message: string;
    newSeri?: string;
    newSira?: string;
  }>;

  // Operations & Billing
  addPreparation: (form: PreparationForm) => void;
  updatePreparation: (form: PreparationForm) => void;
  assignPreparationStaff: (
    preparationId: string,
    staffUserId: string
  ) => { ok: boolean; message: string };
  addShipment: (shipment: ShipmentRecord) => void;
  updateShipment: (shipment: ShipmentRecord) => void;
  addStartup: (startup: StartupForm) => void;
  updateStartup: (startup: StartupForm) => void;
  addMaintenanceQuote: (quote: MaintenanceQuote) => void;
  updateMaintenanceQuote: (quote: MaintenanceQuote) => void;
  addInvoice: (invoice: Invoice) => void;
  updateInvoice: (invoice: Invoice) => void;

  // User-Extensible Processes & Stages
  addCustomStage: (stage: CustomStage) => void;
  addCustomProcess: (item: CustomProcessItem) => void;
  updateCustomProcess: (item: CustomProcessItem) => void;
  deleteCustomProcess: (id: string) => void;

  // Bitrix24 Timeline & Automation Robots
  addTimelineEntry: (
    entry: Omit<TimelineEntry, 'id' | 'createdAt' | 'authorName' | 'authorInitials'>
  ) => void;
  toggleTimelineTask: (entryId: string) => void;
  markNotificationsRead: (notificationIds: string[]) => void;
  toggleAutomationRule: (ruleId: string) => void;
  addAutomationRule: (rule: Omit<AutomationRule, 'id'>) => void;

  // Organization & Permission actions
  updateDepartment: (dept: Department) => void;
  addDepartment: (dept: Department) => void;
  updateRoleModulePerm: (
    roleId: string,
    moduleId: ModuleId,
    key: keyof ModulePermission,
    value: boolean
  ) => void;
  updateRoleFieldPerm: (roleId: string, field: FieldKey, access: FieldAccess) => void;
  updateUserAssignment: (userId: string, departmentId: string, roleId: string) => void;
  addUser: (user: User) => void;
  updateUser: (user: User) => void;
  deleteUser: (userId: string) => void;

  // System Settings, Custom Fields & Document Templates
  systemSettings: SystemSettings;
  updateSystemSettings: (settings: SystemSettings) => void;
}

const CRMContext = createContext<CRMContextValue | null>(null);

function makeTimestamp(): string {
  const now = new Date();
  return `${now.toLocaleDateString('tr-TR')} ${now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })}`;
}

function normalizePorkodErrorMessage(message: string): string {
  const htmlStart = message.search(/<(?:!doctype|html|body|div|span|table)\b/i);
  if (htmlStart >= 0) {
    const prefix = message.slice(0, htmlStart).replace(/\s+/g, ' ').trim();
    return prefix || 'Porkod HTML hata yanıtı verdi; ERP işlem durumu doğrulanamadı.';
  }
  return message.replace(/\s+/g, ' ').trim();
}

function mergeById<Item extends { id: string }>(existing: Item[], incoming: Item[]): Item[] {
  const records = new Map(existing.map((item) => [item.id, item]));
  for (const item of incoming) records.set(item.id, item);
  return Array.from(records.values());
}

function mergeSyncedRecords<
  Item extends { id: string; porkodSeri?: string; porkodSira?: string },
>(
  existing: Item[],
  pushed: Item[],
  failed: Item[],
  incoming: Item[],
  liveIdPrefix: string
): Item[] {
  const keyOf = (record: Item) =>
    record.porkodSeri && record.porkodSira
      ? `${record.porkodSeri}-${record.porkodSira}`
      : record.id;
  const protectedKeys = new Set([...pushed, ...failed].map(keyOf));
  const incomingKeys = new Set(incoming.map(keyOf));
  const retained = existing.filter((record) => {
    const key = keyOf(record);
    return (
      !protectedKeys.has(key) &&
      (!record.id.startsWith(liveIdPrefix) || !incomingKeys.has(key))
    );
  });
  const retainedKeys = new Set(retained.map(keyOf));
  return [
    ...pushed,
    ...failed,
    ...retained,
    ...incoming.filter(
      (record) => !protectedKeys.has(keyOf(record)) && !retainedKeys.has(keyOf(record))
    ),
  ];
}

export const CRMProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CRMState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CRMState;
        return {
          ...parsed,
          readNotificationsByUser: parsed.readNotificationsByUser ?? {},
          systemSettings: parsed.systemSettings ?? INITIAL_STATE.systemSettings,
        };
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_STATE;
  });
  const [mikroLiveConnected, setMikroLiveConnected] = useState(false);
  const [mikroStatusText, setMikroStatusText] = useState('Test DB Bağlanıyor...');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const activeUser = useMemo(() => {
    const user = state.users.find((u) => u.id === state.activeUserId) ?? state.users[0];
    const roleOverride = state.roles.find((role) => role.id === state.activeRoleOverrideId);
    return roleOverride
      ? {
          ...user,
          roleId: roleOverride.id,
          departmentId: roleOverride.departmentId,
          title: roleOverride.name,
        }
      : user;
  }, [state.users, state.activeUserId, state.activeRoleOverrideId, state.roles]);

  const activeRole = useMemo(
    () => state.roles.find((r) => r.id === activeUser.roleId),
    [state.roles, activeUser]
  );

  const activeDepartment = useMemo(
    () => state.departments.find((d) => d.id === activeUser.departmentId),
    [state.departments, activeUser]
  );

  const activeCompany = useMemo(
    () => MIKRO_COMPANIES.find((c) => c.id === state.activeCompanyId) ?? MIKRO_COMPANIES[0],
    [state.activeCompanyId]
  );

  const visibleDepartmentIds = useMemo(
    () => getVisibleDepartmentIds(activeUser, state.departments),
    [activeUser, state.departments]
  );

  const buildLog = (
    module: string,
    action: string,
    entityRef: string,
    details: string
  ): AuditLogEntry => ({
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: makeTimestamp(),
    userId: activeUser.id,
    userName: activeUser.name,
    departmentCode: activeDepartment?.code ?? 'SYS',
    module,
    action,
    entityRef,
    details,
  });

  const commercialTermsChanged = (
    previous: { customerId: string; items: OrderLineItem[] },
    next: { customerId: string; items: OrderLineItem[] },
  ) => {
    const terms = (record: { items: OrderLineItem[] }) => JSON.stringify(record.items.map((item) => ({
      lineType: item.lineType,
      productId: item.productId,
      quantity: item.quantity,
      currency: item.currency,
      exchangeRate: item.exchangeRate,
      unitPrice: item.unitPrice,
      discountPercent: item.discountPercent,
      discount2Percent: item.discount2Percent,
      vatRate: item.vatRate,
    })));
    return previous.customerId !== next.customerId || terms(previous) !== terms(next);
  };

  const evaluateQuoteApproval = (quote: SalesQuote, previous?: SalesQuote): SalesQuote => {
    const changedCommercialTerms = !previous || commercialTermsChanged(previous, quote);
    const canApprove = getModulePermission(activeRole, 'approvals').approve;
    if (
      quote.approvalApproved &&
      quote.status === 'Onaylandı' &&
      !changedCommercialTerms &&
      canApprove
    ) {
      return quote;
    }

    const reasons: string[] = [];
    for (const item of quote.items) {
      const product = state.products.find((candidate) => candidate.id === item.productId);
      const combinedDiscount =
        100 * (1 - (1 - item.discountPercent / 100) * (1 - (item.discount2Percent ?? 0) / 100));
      if (product?.porkodPolicyDataAvailable === false) {
        reasons.push(`${product.name}: KDV/iskonto/garanti koşulları Porkod'dan alınamadı`);
      } else if (product && combinedDiscount > product.maxDiscountPercent) {
        reasons.push(`${product.name}: toplam iskonto %${combinedDiscount.toFixed(2)} (limit %${product.maxDiscountPercent})`);
      }
    }

    const customer = state.customers.find((candidate) => candidate.id === quote.customerId);
    const quoteTotal = calcLineTotals(quote.items).grandTotal;
    if (customer?.porkodCreditDataAvailable === false && quoteTotal > 0) {
      reasons.push('Cari kredi limiti ve bakiyesi Porkod listesinden alınamadı');
    } else if (customer && quoteTotal > customer.creditLimit - customer.balance) {
      reasons.push('Cari kullanılabilir kredi limiti aşıldı');
    }
    if (
      previous?.approvalApproved &&
      changedCommercialTerms &&
      quote.status !== 'İptal Edildi' &&
      quote.status !== 'Siparişe Çevrildi'
    ) {
      reasons.push('Onay sonrası ticari koşullar değiştirildi');
    }

    if (reasons.length && quote.status !== 'İptal Edildi' && quote.status !== 'Siparişe Çevrildi') {
      return {
        ...quote,
        status: 'Onay Bekliyor',
        approvalReason: reasons.join('; '),
        approvalApproved: false,
      };
    }

    if (
      quote.status === 'Onaylandı' &&
      !getModulePermission(activeRole, 'approvals').approve
    ) {
      return {
        ...quote,
        status: 'Onay Bekliyor',
        approvalReason: quote.approvalReason || 'Yetkili onayı bekleniyor',
        approvalApproved: false,
      };
    }
    if (
      quote.status === 'Onaylandı' &&
      !quote.approvalApproved &&
      previous?.status !== 'Onaylandı'
    ) {
      return {
        ...quote,
        status: 'Onay Bekliyor',
        approvalReason: quote.approvalReason || 'Yetkili onayı bekleniyor',
        approvalApproved: false,
      };
    }

    return {
      ...quote,
      approvalReason: quote.status === 'Onay Bekliyor' ? quote.approvalReason : undefined,
      approvalApproved: quote.status === 'Onaylandı' ? quote.approvalApproved : false,
    };
  };

  const performLiveSync = async (): Promise<{ ok: boolean; message: string }> => {
    try {
      // Retry only records explicitly marked unsynced; never push seed/local-only records on a global sync.
      const localQuotes = state.quotes.filter((quote) => quote.porkodDirty || quote.porkodWriteError);
      const localOrders = state.orders.filter((order) => order.porkodDirty || order.porkodWriteError);
      const syncedQuotes = await Promise.all(localQuotes.map((q) => persistQuoteRecord(q, q.items)));
      const pushedQuotes = syncedQuotes.filter((q) => !!q.porkodSira && !q.porkodDirty);
      const failedQuotes = syncedQuotes.filter((q) => q.porkodDirty);
      const syncedOrders = await Promise.all(localOrders.map((o) => persistOrderRecord(o, o.items)));
      const pushedOrders = syncedOrders.filter((o) => !!o.porkodSira && !o.porkodDirty);
      const failedOrders = syncedOrders.filter((o) => o.porkodDirty);

      const res = await fetch('/api/porkod/sync', { method: 'POST' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        const errMsg = json.error || `HTTP ${res.status}`;
        setMikroLiveConnected(false);
        setMikroStatusText(
          errMsg.includes('SESSION_EXPIRED') ? 'Oturum Süresi Doldu' : 'Bağlantı Hatası'
        );
        return { ok: false, message: errMsg };
      }

      const now = new Date();
      const stamp = `${now.toLocaleDateString('tr-TR')} ${now.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
      const { customers, products, quotes, orders, startups } = json.data;
      const counts = json.counts;

      setMikroLiveConnected(true);
      setMikroStatusText(
        `ELEK_TEST Canlı (${counts.customers} Cari • ${counts.products} Stok)`
      );

      setState((prev) => ({
        ...prev,
        lastMikroSyncAt: stamp,
        customers: mergeById(prev.customers, customers),
        products: mergeById(prev.products, products),
        quotes: mergeSyncedRecords(
          prev.quotes,
          pushedQuotes,
          failedQuotes,
          quotes as SalesQuote[],
          'pk-qt-'
        ),
        orders: mergeSyncedRecords(
          prev.orders,
          pushedOrders,
          failedOrders,
          orders as SalesOrder[],
          'pk-ord-'
        ),
        startups: mergeById(prev.startups, startups),
        auditLogs: [
          buildLog(
            'Mikro / Test DB',
            'Canlı Senkronizasyon',
            'TUNCMATIK_ELEK_TEST',
            `${counts.customers} Cari, ${counts.products} Stok, ${counts.quotes} Teklif, ${counts.orders} Sipariş, ${counts.startups} Teknik Servis kaydı canlı çekildi.`
          ),
          ...prev.auditLogs,
        ],
      }));
      return {
        ok: true,
        message: `${counts.customers} Cari, ${counts.products} Stok, ${counts.quotes} Teklif, ${counts.orders} Sipariş, ${counts.startups} Servis çekildi.`,
      };
    } catch (e) {
      setMikroLiveConnected(false);
      setMikroStatusText('Köprü Sunucu Kapalı');
      return {
        ok: false,
        message: e instanceof Error ? e.message : 'Bağlantı kurulamadı',
      };
    }
  };

  // Lightweight status check on mount — avoids heavy full sync until user clicks "Ara" or "Senkronize Et"
  useEffect(() => {
    let active = true;
    fetch('/api/porkod/status')
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json.connected) {
          setMikroLiveConnected(true);
          setMikroStatusText('ELEK_TEST Bağlı • Ara ile Sorgula');
        } else {
          setMikroLiveConnected(false);
          setMikroStatusText(json.reason || 'Oturum Gerekli');
        }
      })
      .catch(() => {
        if (!active) return;
        setMikroLiveConnected(false);
        setMikroStatusText('Köprü Sunucu Kapalı');
      });
    return () => {
      active = false;
    };
  }, []);

  const searchPorkod: CRMContextValue['searchPorkod'] = async (
    entity,
    filters,
    limit = 50,
    offset = 0
  ) => {
    try {
      const res = await fetch('/api/porkod/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity, filters, limit, offset }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        return {
          ok: false,
          items: [],
          totalInDb: 0,
          nextOffset: 0,
          fromLive: false,
          message: json.error || `HTTP ${res.status}`,
        };
      }
      setMikroLiveConnected(true);
      const returnedItems = Array.isArray(json.items) ? json.items : [];
      const extraCustomers = Array.isArray(json.customers) ? json.customers : [];
      const extraProducts = Array.isArray(json.products) ? json.products : [];

      setState((prev) => {
        const mergeById = <Item extends { id: string }>(
          existing: Item[],
          incoming: Item[],
          protectDirty = false
        ): Item[] => {
          if (incoming.length === 0) return existing;
          const byId = new Map<string, Item>();
          for (const it of existing) byId.set(it.id, it);
          for (const it of incoming) {
            const cur = byId.get(it.id) as (Item & { porkodDirty?: boolean }) | undefined;
            if (protectDirty && cur?.porkodDirty) continue;
            byId.set(it.id, it);
          }
          return Array.from(byId.values());
        };
        const mergeQuotes = (existing: SalesQuote[], incoming: SalesQuote[]): SalesQuote[] => {
          const byId = new Map<string, SalesQuote>();
          const keyOf = (quote: SalesQuote) =>
            quote.porkodSeri && quote.porkodSira
              ? `${quote.porkodSeri}-${quote.porkodSira}`
              : undefined;

          for (const quote of existing) {
            const key = keyOf(quote);
            const duplicate = key
              ? Array.from(byId.values()).find((current) => keyOf(current) === key)
              : undefined;
            if (!duplicate) {
              byId.set(quote.id, quote);
              continue;
            }

            const preferred = duplicate.porkodDirty || !duplicate.id.startsWith('pk-qt-')
              ? duplicate
              : quote;
            const secondary = preferred === duplicate ? quote : duplicate;
            byId.delete(duplicate.id);
            byId.set(preferred.id, {
              ...secondary,
              ...preferred,
              id: preferred.id,
            });
          }

          for (const quote of incoming) {
            const key = keyOf(quote);
            const current = key
              ? Array.from(byId.values()).find((item) => keyOf(item) === key)
              : byId.get(quote.id);
            if (current?.porkodDirty) continue;

            if (!current) {
              byId.set(quote.id, quote);
              continue;
            }

            const lastDecision = current.approvalHistory?.[current.approvalHistory.length - 1];
            const hasValidLocalDecision =
              (lastDecision?.decision === 'approved' && current.status === 'Onaylandı') ||
              (lastDecision?.decision === 'rejected' && current.status === 'Hazırlanıyor');
            byId.set(current.id, {
              ...current,
              ...quote,
              id: current.id,
              status: hasValidLocalDecision ? current.status : quote.status,
              approvalReason: current.approvalReason,
              approvalNote: current.approvalNote,
              approvalApproved: current.approvalApproved,
              approvalHistory: current.approvalHistory,
              customFieldValues: current.customFieldValues,
            });
          }

          return Array.from(byId.values());
        };

        return {
          ...prev,
          customers: mergeById(
            prev.customers,
            entity === 'customers' ? returnedItems : extraCustomers
          ),
          products: mergeById(
            prev.products,
            entity === 'products' ? returnedItems : extraProducts
          ),
          quotes:
            entity === 'quotes'
              ? mergeQuotes(prev.quotes, returnedItems)
              : prev.quotes,
          orders:
            entity === 'orders'
              ? mergeById(prev.orders, returnedItems, true)
              : prev.orders,
          startups:
            entity === 'startups'
              ? mergeById(prev.startups, returnedItems)
              : prev.startups,
        };
      });

      return {
        ok: true,
        items: returnedItems,
        totalInDb: Number(json.totalInDb ?? returnedItems.length),
        nextOffset: Number(json.nextOffset ?? offset + returnedItems.length),
        fromLive: true,
      };
    } catch (e) {
      return {
        ok: false,
        items: [],
        totalInDb: 0,
        nextOffset: 0,
        fromLive: false,
        message: e instanceof Error ? e.message : 'Köprü sunucuya ulaşılamadı.',
      };
    }
  };

  const resolveCustomerContext = (customerId: string, addressId: string) => {
    const customer = state.customers.find((c) => c.id === customerId);
    const address =
      customer?.addresses.find((a) => a.id === addressId) ?? customer?.addresses[0] ?? undefined;
    return { customer, address };
  };

  const validatePorkodLineData = (items: OrderLineItem[]) => {
    for (const item of items) {
      const product = state.products.find((candidate) => candidate.id === item.productId);
      if (!product) return 'Ürün kartı bulunamadı; Porkod satır yazımı yapılamadı.';
      if (product.porkodPolicyDataAvailable === false || item.vatRate <= 0) {
        return `${product.name}: KDV/iskonto koşulları ERP'den doğrulanamadı; satır yazımı durduruldu.`;
      }
      if (
        item.currency &&
        item.currency !== 'TRY' &&
        !(item.exchangeRate && item.exchangeRate > 0)
      ) {
        return `${product.name}: döviz kuru bulunamadı; satır yazımı durduruldu.`;
      }
    }
    return '';
  };

  const persistCommercialLines = async (
    kind: 'quote' | 'order',
    record: SalesQuote | SalesOrder,
    previousItems: OrderLineItem[] = []
  ): Promise<{ items: OrderLineItem[]; ok: boolean; message: string }> => {
    if (!record.porkodSira || record.items.length === 0) {
      return { items: record.items, ok: true, message: '' };
    }
    const quote = kind === 'quote' ? (record as SalesQuote) : undefined;
    const order = kind === 'order' ? (record as SalesOrder) : undefined;
    const orderTypeCode =
      order?.orderType === 'Konsinye' ? 1 : order?.orderType === 'İhracat' ? 3 : 0;
    const messages: string[] = [];
    let ok = true;

    const items = record.items.map((item) => ({ ...item }));
    if (items.some((item) => !item.porkodSatirId)) {
      try {
        const res = await fetch(
          `/api/porkod/${kind}/lines?seri=${encodeURIComponent(record.porkodSeri || '')}&sira=${encodeURIComponent(record.porkodSira)}`
        );
        const json = await res.json();
        if (!res.ok || !json.ok || !Array.isArray(json.satirLines)) {
          return {
            items,
            ok: false,
            message: json.error || `Porkod satırları eşleştirilemedi (HTTP ${res.status}).`,
          };
        }
        const rows: Array<{ satirId: string; sku: string; lineNo: string }> = json.satirLines;
        const used = new Set<string>();
        for (const item of items) {
          if (item.porkodSatirId) continue;
          const product = state.products.find((p) => p.id === item.productId);
          const match =
            rows.find(
              (row) => !used.has(row.satirId) && !!product && row.sku === product.sku
            ) || rows.find((row) => !used.has(row.satirId));
          if (match) {
            used.add(match.satirId);
            item.porkodSatirId = match.satirId;
          }
        }
      } catch (error) {
        return {
          items,
          ok: false,
          message: `Porkod satırları eşleştirilemedi: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }

    const removedIds = previousItems
      .filter(
        (old) =>
          !!old.porkodSatirId &&
          !record.items.some(
            (item) => item.id === old.id || item.porkodSatirId === old.porkodSatirId
          )
      )
      .map((old) => String(old.porkodSatirId));
    if (removedIds.length > 0) {
      try {
        const res = await fetch(`/api/porkod/${kind}/delete-line`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            satirIds: removedIds,
            ...(kind === 'order' ? { orderTypeCode } : {}),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          return {
            items,
            ok: false,
            message: json.porkodResponse?.message || 'Porkod satırı silinemedi; yeni satır yazımı durduruldu.',
          };
        }
      } catch (error) {
        return {
          items,
          ok: false,
          message: `Porkod satırı silme köprüsüne ulaşılamadı: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }

    for (const item of items) {
      const product = state.products.find((p) => p.id === item.productId);
      if (!product) continue;
      const customerCode =
        state.customers.find((c) => c.id === record.customerId)?.code || '';
      const payload =
        kind === 'quote'
          ? {
              seri: record.porkodSeri || '',
              sira: record.porkodSira,
              satirId: item.porkodSatirId || '0',
              customerCode,
              sku: product.sku,
              lineType: item.lineType || 'Stok',
              quantity: item.quantity,
              currency: item.currency || quote?.currency || 'TRY',
              exchangeRate: item.exchangeRate ?? quote?.exchangeRate ?? 1,
              unitPrice: item.unitPrice,
              discount1: item.discountPercent,
              discount2: item.discount2Percent || 0,
              vatRate: item.vatRate ?? product.vatRate ?? 0,
            }
          : {
              seri: record.porkodSeri || '',
              sira: record.porkodSira,
              satirId: item.porkodSatirId || '0',
              customerCode,
              orderType: order?.orderType || 'Normal',
              lineType: item.lineType || 'Stok',
              sku: product.sku,
              quantity: item.quantity,
              currency: item.currency || 'TRY',
              exchangeRate: item.exchangeRate || 1,
              unitPrice: item.unitPrice,
              discount1: item.discountPercent,
              discount2: item.discount2Percent || 0,
              vatRate: item.vatRate ?? product.vatRate ?? 0,
              warehouseCode: order?.warehouse === 'Merkez Depo' ? '0' : '0',
              deliveryDate: order?.deliveryDate || new Date().toISOString().slice(0, 10),
            };
      try {
        const res = await fetch(`/api/porkod/${kind}/save-line`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          ok = false;
          messages.push(json.porkodResponse?.message || 'Satır kaydedilemedi.');
        }
      } catch {
        ok = false;
        messages.push('Satır kayıt köprüsüne ulaşılamadı.');
      }
    }

    return { items, ok, message: [...new Set(messages)].join(' | ') };
  };

  const persistQuoteRecord = async (
    quote: SalesQuote,
    previousItems: OrderLineItem[] = []
  ): Promise<SalesQuote> => {
    const fail = (message: string): SalesQuote => ({
      ...quote,
      porkodDirty: true,
      porkodWriteError: message,
    });
    const lineDataError = validatePorkodLineData(quote.items);
    if (lineDataError) return fail(lineDataError);
    const { customer, address } = resolveCustomerContext(quote.customerId, quote.shippingAddressId);
    if (!customer) return fail('Cari bulunamadı; Porkod yazımı yapılamadı.');
    try {
      const res = await fetch('/api/porkod/quote/save-header', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seri: quote.porkodSeri || '',
          sira: quote.porkodSira || '',
          quoteNo: quote.quoteNo,
          customerCode: customer.code,
          addressNo: '',
          addressText: address?.fullAddress || '',
          salesRepCode: quote.salesRepCode,
          currency: quote.currency || 'TRY',
          exchangeRate: quote.exchangeRate || 1,
          issueDate: quote.issueDate,
          validUntil: quote.validUntil,
          deliveryType: quote.deliveryType || '',
          paymentPlanDays: quote.paymentPlanDays || 0,
          projectCode: quote.projectCode,
          responsibilityCenter: quote.responsibilityCenter,
          status: quote.status,
          notes: quote.notes,
          deviceSerialNo: quote.deviceSerialNo,
          deviceModel: quote.deviceModel,
          customerTrackingNo: quote.customerTrackingNo,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        return fail(json.error || json.porkodResponse?.message || `HTTP ${res.status}`);
      }
      const seri = String(json.seri || quote.porkodSeri || 'TS');
      const sira = String(json.sira || quote.porkodSira || '');
      const headerSaved: SalesQuote = {
        ...quote,
        quoteNo: quote.porkodSira ? quote.quoteNo : `${seri}-${sira}`,
        porkodSeri: seri,
        porkodSira: sira,
        porkodId: json.porkodId || quote.porkodId,
      };
      const lines = await persistCommercialLines('quote', headerSaved, previousItems);
      const notesError =
        json.notesResponse && json.notesResponse.ok === false
          ? `Porkod evrak açıklamaları uyarısı: ${json.notesResponse.message}`
          : undefined;
      const lineError = lines.ok ? undefined : lines.message;
      const error = [notesError, lineError].filter(Boolean).join(' | ') || undefined;
      return {
        ...headerSaved,
        items: lines.items,
        porkodDirty: !!error,
        porkodWriteError: error,
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : 'Köprü sunucuya ulaşılamadı.');
    }
  };

  const persistOrderRecord = async (
    order: SalesOrder,
    previousItems: OrderLineItem[] = []
  ): Promise<SalesOrder> => {
    const fail = (message: string): SalesOrder => ({
      ...order,
      porkodDirty: true,
      porkodWriteError: message,
    });
    const lineDataError = validatePorkodLineData(order.items);
    if (lineDataError) return fail(lineDataError);
    const { customer, address } = resolveCustomerContext(order.customerId, order.shippingAddressId);
    if (!customer) return fail('Cari bulunamadı; Porkod yazımı yapılamadı.');
    try {
      const res = await fetch('/api/porkod/order/save-header', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seri: order.porkodSeri || '',
          sira: order.porkodSira || '',
          orderNo: order.orderNo,
          orderType: order.orderType,
          customerCode: customer.code,
          addressNo: '',
          addressText: address?.fullAddress || '',
          salesRepCode: order.salesRepCode,
          warehouseCode: order.warehouse === 'Merkez Depo' ? '0' : '',
          deliveryType: order.deliveryType || '',
          paymentPlanDays: order.paymentPlanDays || 0,
          projectCode: order.projectCode,
          responsibilityCenter: order.responsibilityCenter,
          orderDate: order.orderDate,
          deliveryDate: order.deliveryDate,
          status: order.status,
          notes: order.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        return fail(json.error || json.porkodResponse?.message || `HTTP ${res.status}`);
      }
      const seri = String(json.seri || order.porkodSeri || '');
      const sira = String(json.sira || order.porkodSira || '');
      const headerSaved: SalesOrder = {
        ...order,
        orderNo: order.porkodSira ? order.orderNo : `${seri}-${sira}`,
        porkodSeri: seri,
        porkodSira: sira,
        porkodId: json.porkodId || order.porkodId,
      };
      const lines = await persistCommercialLines('order', headerSaved, previousItems);
      const notesError =
        json.notesResponse && json.notesResponse.ok === false
          ? `Porkod evrak açıklamaları uyarısı: ${json.notesResponse.message}`
          : undefined;
      const lineError = lines.ok ? undefined : lines.message;
      const error = [notesError, lineError].filter(Boolean).join(' | ') || undefined;
      return {
        ...headerSaved,
        items: lines.items,
        porkodDirty: !!error,
        porkodWriteError: error,
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : 'Köprü sunucuya ulaşılamadı.');
    }
  };

  const callPorkodAction: CRMContextValue['callPorkodAction'] = async (kind, action, payload) => {
    try {
      const res = await fetch(`/api/porkod/${kind}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      const ok = res.ok && json.ok !== false;
      const message =
        (typeof json.message === 'string' && json.message) ||
        json.error ||
        json.porkodResponse?.message ||
        (ok ? 'İşlem tamamlandı.' : 'Porkod aksiyonu başarısız.');
      const result = {
        ok,
        message: ok ? message : normalizePorkodErrorMessage(message),
        newSeri: json.newSeri ? String(json.newSeri) : undefined,
        newSira: json.newSira ? String(json.newSira) : undefined,
      };
      setState((prev) => ({
        ...prev,
        auditLogs: [
          buildLog(
            kind === 'quote' ? 'Verilen Teklifler' : 'Alınan Siparişler',
            `Porkod Aksiyonu: ${action}`,
            `${payload.seri || ''}-${payload.sira || ''}`,
            `${ok ? 'Başarılı' : 'Uyarı'}: ${message}`
          ),
          ...prev.auditLogs,
        ],
      }));
      return result;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Köprü sunucuya ulaşılamadı.';
      return { ok: false, message };
    }
  };

  const systemSettings: SystemSettings = state.systemSettings ?? INITIAL_STATE.systemSettings!;

  const value: CRMContextValue = {
    state,
    activeUser,
    activeRole,
    activeDepartment,
    activeCompany,
    visibleDepartmentIds,
    mikroLiveConnected,
    mikroStatusText,
    systemSettings,
    setActiveUser: (userId) =>
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        const userCurrency = prev.displayCurrencyByUser?.[userId] ?? 'TRY';
        return {
          ...prev,
          activeUserId: userId,
          activeRoleOverrideId: undefined,
          displayCurrency: userCurrency,
          auditLogs: [
            buildLog(
              'Oturum',
              'Kullanıcı Geçişi',
              target?.name ?? userId,
              `Aktif oturum ${target?.name ?? userId} kullanıcısına geçirildi.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),
    setActiveRole: (roleId) =>
      setState((prev) => {
        const role = roleId ? prev.roles.find((entry) => entry.id === roleId) : undefined;
        if (roleId && !role) return prev;
        return {
          ...prev,
          activeRoleOverrideId: role?.id,
          auditLogs: [
            buildLog(
              'Oturum',
              'Rol Simülasyonu',
              role?.name ?? 'Varsayılan Rol',
              role
                ? `İzinler "${role.name}" rol profiliyle simüle ediliyor.`
                : 'Rol simülasyonu kapatıldı; kullanıcının varsayılan rolü kullanılıyor.'
            ),
            ...prev.auditLogs,
          ],
        };
      }),
    setActiveCompany: (companyId) =>
      setState((prev) => {
        const comp = MIKRO_COMPANIES.find((c) => c.id === companyId);
        return {
          ...prev,
          activeCompanyId: companyId,
          auditLogs: [
            buildLog(
              'Mikro ERP',
              'Şirket Değişimi',
              comp?.dbName ?? companyId,
              `Aktif Mikro veritabanı ${comp?.shortName ?? companyId} olarak seçildi.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),
    setDisplayCurrency: (currency) =>
      setState((prev) => ({
        ...prev,
        displayCurrency: currency,
        displayCurrencyByUser: {
          ...(prev.displayCurrencyByUser ?? {}),
          [prev.activeUserId]: currency,
        },
      })),
    syncWithMikro: performLiveSync,
    searchPorkod,
    getPorkodDocumentOptions: async (document) => {
      try {
        const res = await fetch(`/api/porkod/options?document=${document}`);
        const json = await res.json();
        if (!res.ok || !json.ok) {
          return {
            ok: false,
            deliveryTypes: [],
            salesReps: [],
            message: json.error || `HTTP ${res.status}`,
          };
        }
        const parseOptions = (value: unknown): PorkodSelectOption[] | null => {
          if (!Array.isArray(value)) return null;
          const options = value.filter(
            (item): item is PorkodSelectOption =>
              !!item &&
              typeof item === 'object' &&
              'value' in item &&
              typeof item.value === 'string' &&
              'label' in item &&
              typeof item.label === 'string'
          );
          return options.length === value.length ? options : null;
        };
        const deliveryTypes = parseOptions(json.deliveryTypes);
        const salesReps = parseOptions(json.salesReps);
        if (!deliveryTypes || !salesReps || !deliveryTypes.length || !salesReps.length) {
          return {
            ok: false,
            deliveryTypes: [],
            salesReps: [],
            message: 'Porkod seçim listeleri eksik veya beklenen biçimde değil.',
          };
        }
        return {
          ok: true,
          deliveryTypes,
          salesReps,
        };
      } catch (error) {
        return {
          ok: false,
          deliveryTypes: [],
          salesReps: [],
          message: error instanceof Error ? error.message : 'Porkod seçenekleri alınamadı.',
        };
      }
    },
    updatePorkodCookie: async (cookie: string) => {
      try {
        const res = await fetch('/api/porkod/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cookie }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          return { ok: false, message: json.error || 'Cookie güncellenemedi' };
        }
        return await performLiveSync();
      } catch (e) {
        return {
          ok: false,
          message: e instanceof Error ? e.message : 'Bağlantı hatası',
        };
      }
    },
    formatAmount: (amountTRY) =>
      formatMoney(
        amountTRY,
        state.displayCurrencyByUser?.[activeUser.id] ?? state.displayCurrency,
        {
          TRY: 1,
          USD: systemSettings.exchangeRates.USD || DEFAULT_EXCHANGE_RATES.USD,
          EUR: systemSettings.exchangeRates.EUR || DEFAULT_EXCHANGE_RATES.EUR,
          updatedAt: DEFAULT_EXCHANGE_RATES.updatedAt,
        }
      ),
    resetDemoData: () => {
      localStorage.removeItem(STORAGE_KEY);
      setState(INITIAL_STATE);
    },
    hasModulePerm: (moduleId) => getModulePermission(activeRole, moduleId),
    fieldAccess: (field) => getFieldAccess(activeRole, field),
    canViewDept: (departmentId) =>
      canViewDepartmentRecord(activeUser, departmentId, state.departments),

    addCustomer: (customer) =>
      setState((prev) => ({
        ...prev,
        customers: [customer, ...prev.customers],
        auditLogs: [
          buildLog(
            'Cariler',
            'Yeni Cari Eklendi',
            customer.code,
            `${customer.name} (${customer.customerGroup}) cari kartı oluşturuldu.`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateCustomer: (customer) =>
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === customer.id ? customer : c)),
        auditLogs: [
          buildLog(
            'Cariler',
            'Cari Güncellendi',
            customer.code,
            `${customer.name} cari bilgileri / sevk adresleri güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    addOpportunity: (opp) =>
      setState((prev) => ({
        ...prev,
        opportunities: [opp, ...prev.opportunities],
        auditLogs: [
          buildLog(
            'Fırsatlar',
            'Yeni Fırsat',
            opp.code,
            `"${opp.title}" (${opp.sectorGroup} • ${opp.valueRange}) oluşturuldu.`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateOpportunity: (opp) =>
      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) => (o.id === opp.id ? opp : o)),
        auditLogs: [
          buildLog(
            'Fırsatlar',
            'Fırsat Güncelleme',
            opp.code,
            `Fırsat durumu "${opp.status}" olarak güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    addDevice: (device) =>
      setState((prev) => ({
        ...prev,
        devices: [device, ...prev.devices],
        auditLogs: [
          buildLog(
            'Cihaz Sicil',
            'Yeni Cihaz Kaydı',
            device.serialNo,
            `Seri No ${device.serialNo} cihaz sicil ve garanti kartı oluşturuldu.`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateDevice: (device) =>
      setState((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === device.id ? device : d)),
      })),

    addWarehouseTransfer: (transfer) =>
      setState((prev) => ({
        ...prev,
        warehouseTransfers: [transfer, ...prev.warehouseTransfers],
        products: prev.products.map((p) => {
          if (p.id !== transfer.productId) return p;
          const srcQty = p.warehouseStock[transfer.sourceWarehouse] ?? 0;
          const dstQty = p.warehouseStock[transfer.targetWarehouse] ?? 0;
          return {
            ...p,
            warehouseStock: {
              ...p.warehouseStock,
              [transfer.sourceWarehouse]: Math.max(0, srcQty - transfer.quantity),
              [transfer.targetWarehouse]: dstQty + transfer.quantity,
            },
          };
        }),
        auditLogs: [
          buildLog(
            'Depolar Arası Sevk',
            'Depo Transferi',
            transfer.transferNo,
            `${transfer.sourceWarehouse} → ${transfer.targetWarehouse} (${transfer.quantity} adet) transfer edildi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    addQuote: async (quote, skipPersist = false) => {
      const gatedQuote = evaluateQuoteApproval(quote);
      const saved = skipPersist ? gatedQuote : await persistQuoteRecord(gatedQuote, gatedQuote.items);
      const synced = skipPersist || saved.porkodSira !== quote.porkodSira;
      setState((prev) => ({
        ...prev,
        quotes: [saved, ...prev.quotes],
        auditLogs: [
          buildLog(
            'Verilen Teklifler',
            'Yeni Teklif',
            `${saved.quoteNo} (Rev.${saved.revisionNo})`,
            `${saved.items.length} kalemli kurumsal teklif oluşturuldu. ${
              saved.porkodWriteError
                ? `Porkod yazım uyarısı: ${saved.porkodWriteError}`
                : synced
                  ? `Porkod TUNCMATIK ELEK_TEST: ${saved.porkodSeri}-${saved.porkodSira}`
                  : 'Porkod yazımı yapılmadı.'
            }`
          ),
          ...prev.auditLogs,
        ],
      }));
      return saved;
    },
    updateQuote: async (quote) => {
      const previous = state.quotes.find((q) => q.id === quote.id);
      const gatedQuote = evaluateQuoteApproval(quote, previous);
      const saved = await persistQuoteRecord(gatedQuote, previous?.items || quote.items);
      setState((prev) => ({
        ...prev,
        quotes: prev.quotes.map((q) => (q.id === saved.id ? saved : q)),
        auditLogs: [
          buildLog(
            'Verilen Teklifler',
            'Durum / Güncelleme',
            `${saved.quoteNo} (Rev.${saved.revisionNo})`,
            `Teklif durumu "${saved.status}" olarak güncellendi. ${
              saved.porkodWriteError
                ? `Porkod yazım uyarısı: ${saved.porkodWriteError}`
                : 'Porkod yazımı kabul edildi; ERP durumu ayrıca doğrulanmadı.'
            }${saved.approvalNote ? ` Onay kararı: ${saved.approvalNote}` : ''}`
          ),
          ...prev.auditLogs,
        ],
      }));
      return saved;
    },
    addOrder: async (order, skipPersist = false) => {
      const gatedOrder: SalesOrder =
        order.status === 'Onaylandı' && !order.approvalApproved
          ? {
              ...order,
              status: 'Onay Bekliyor',
              approvalReason: order.approvalReason || 'Manuel sipariş onay talebi',
            }
          : order;
      const saved = skipPersist
        ? gatedOrder
        : await persistOrderRecord(gatedOrder, gatedOrder.items);
      const synced = skipPersist || saved.porkodSira !== order.porkodSira;
      setState((prev) => ({
        ...prev,
        orders: [saved, ...prev.orders],
        auditLogs: [
          buildLog(
            'Alınan Siparişler',
            'Yeni Sipariş',
            saved.orderNo,
            `${saved.warehouse} çıkışı için ${saved.items.length} kalemli sipariş oluşturuldu${
              saved.quoteRef ? ` (Ref: ${saved.quoteRef})` : ''
            }. Durum: ${saved.status}. ${
              saved.porkodWriteError
                ? `Porkod yazım uyarısı: ${saved.porkodWriteError}`
                : synced
                  ? `Porkod: ${saved.porkodSeri}-${saved.porkodSira}`
                  : 'Porkod yazımı yapılmadı.'
            }`
          ),
          ...prev.auditLogs,
        ],
      }));
      return saved;
    },
    deleteQuote: async (id) => {
      const quote = state.quotes.find((q) => q.id === id);
      if (quote?.porkodSira) {
        const result = await callPorkodAction('quote', 'delete', {
          seri: quote.porkodSeri,
          sira: quote.porkodSira,
        });
        if (!result.ok) {
          return { ok: false, message: `Porkod silme uyarısı: ${result.message}` };
        }
      }
      setState((prev) => ({
        ...prev,
        quotes: prev.quotes.filter((q) => q.id !== id),
        auditLogs: [
          buildLog(
            'Verilen Teklifler',
            'Teklif Silindi',
            quote?.quoteNo || id,
            quote?.porkodSira
              ? `Porkod TUNCMATIK ELEK_TEST kaydı ${quote.porkodSeri}-${quote.porkodSira} silindi.`
              : 'Yerel teklif kaydı silindi.'
          ),
          ...prev.auditLogs,
        ],
      }));
      return {
        ok: true,
        message: quote?.porkodSira
          ? `Teklif ${quote.porkodSeri}-${quote.porkodSira} Porkod TUNCMATIK ELEK_TEST üzerinden silindi.`
          : 'Yerel teklif silindi.',
      };
    },
    deleteOrder: async (id) => {
      const order = state.orders.find((o) => o.id === id);
      if (order?.porkodSira) {
        const result = await callPorkodAction('order', 'delete', {
          seri: order.porkodSeri,
          sira: order.porkodSira,
          orderTypeCode:
            order.orderType === 'Konsinye' ? 1 : order.orderType === 'İhracat' ? 3 : 0,
        });
        if (!result.ok) {
          return { ok: false, message: `Porkod silme uyarısı: ${result.message}` };
        }
      }
      setState((prev) => ({
        ...prev,
        orders: prev.orders.filter((o) => o.id !== id),
        auditLogs: [
          buildLog(
            'Alınan Siparişler',
            'Sipariş Silindi',
            order?.orderNo || id,
            order?.porkodSira
              ? `Porkod TUNCMATIK ELEK_TEST kaydı ${order.porkodSeri}-${order.porkodSira} silindi.`
              : 'Yerel sipariş kaydı silindi.'
          ),
          ...prev.auditLogs,
        ],
      }));
      return {
        ok: true,
        message: order?.porkodSira
          ? `Sipariş ${order.porkodSeri}-${order.porkodSira} Porkod TUNCMATIK ELEK_TEST üzerinden silindi.`
          : 'Yerel sipariş silindi.',
      };
    },
    callPorkodAction,
    updateOrder: async (order) => {
      const previous = state.orders.find((o) => o.id === order.id);
      const changedCommercialTerms =
        previous?.approvalApproved &&
        commercialTermsChanged(previous, order);
      const approvalRequired =
        order.status === 'Onaylandı' &&
        previous?.status !== 'Onaylandı' &&
        !order.approvalApproved;
      const gatedOrder: SalesOrder = changedCommercialTerms || approvalRequired
        ? {
            ...order,
            status: order.status === 'İptal Edildi' ? order.status : 'Onay Bekliyor',
            approvalReason: changedCommercialTerms
              ? 'Onay sonrası ticari koşullar değiştirildi'
              : order.approvalReason || 'Manuel sipariş onay talebi',
            approvalNote: undefined,
            approvalApproved: false,
          }
        : order;
      const saved = await persistOrderRecord(gatedOrder, previous?.items || order.items);
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === saved.id ? saved : o)),
        auditLogs: [
          buildLog(
            'Alınan Siparişler',
            'Sipariş Güncelleme',
            saved.orderNo,
            `Sipariş durumu "${saved.status}" olarak güncellendi. ${
              saved.porkodWriteError
                ? `Porkod yazım uyarısı: ${saved.porkodWriteError}`
                : saved.porkodSira
                  ? 'Porkod TUNCMATIK ELEK_TEST eşitlendi.'
                  : 'Porkod yazımı yapılmadı.'
            }${saved.approvalNote ? ` Onay kararı: ${saved.approvalNote}` : ''}`
          ),
          ...prev.auditLogs,
        ],
      }));
      return saved;
    },
    decideApproval: async (kind, id, decision, reason) => {
      if (!getModulePermission(activeRole, 'approvals').approve) {
        return { ok: false, message: 'Bu işlem için onay yetkiniz bulunmuyor.' };
      }
      if (!reason.trim()) {
        return { ok: false, message: 'Onay veya red gerekçesi zorunludur.' };
      }

      const approved = decision === 'approve';
      const expectedStatus = approved ? 'Onaylandı' : 'Hazırlanıyor';
      const target = kind === 'quote'
        ? state.quotes.find((quote) => quote.id === id)
        : state.orders.find((order) => order.id === id);
      if (!target || target.status !== 'Onay Bekliyor') {
        return { ok: false, message: 'Kayıt artık onay beklemiyor veya bulunamadı.' };
      }

      let syncWarning = '';
      if (kind === 'quote') {
        const quote = target as SalesQuote;
        const saved = await value.updateQuote({
          ...quote,
          status: expectedStatus,
          approvalNote: reason.trim(),
          approvalReason: approved ? undefined : quote.approvalReason,
          approvalApproved: approved,
          approvalHistory: [
            ...(quote.approvalHistory ?? []),
            {
              decision: approved ? 'approved' : 'rejected',
              reason: reason.trim(),
              reviewerId: activeUser.id,
              reviewerName: activeUser.name,
              decidedAt: makeTimestamp(),
            },
          ],
        });
        if (saved.status !== expectedStatus) {
          return {
            ok: false,
            message: `${quote.quoteNo} karar uygulanamadı; kayıt ${saved.status} durumunda kaldı.`,
          };
        }
        if (saved.porkodWriteError) {
          syncWarning = ` Porkod senkron uyarısı: ${saved.porkodWriteError}`;
        }
      } else {
        const order = target as SalesOrder;
        const saved = await value.updateOrder({
          ...order,
          status: expectedStatus,
          approvalNote: reason.trim(),
          approvalReason: approved ? undefined : order.approvalReason,
          approvalApproved: approved,
          approvalHistory: [
            ...(order.approvalHistory ?? []),
            {
              decision: approved ? 'approved' : 'rejected',
              reason: reason.trim(),
              reviewerId: activeUser.id,
              reviewerName: activeUser.name,
              decidedAt: makeTimestamp(),
            },
          ],
        });
        if (saved.status !== expectedStatus) {
          return {
            ok: false,
            message: `${order.orderNo} karar uygulanamadı; kayıt ${saved.status} durumunda kaldı.`,
          };
        }
        if (saved.porkodWriteError) {
          syncWarning = ` Porkod senkron uyarısı: ${saved.porkodWriteError}`;
        }
      }

      const entityNo = kind === 'quote'
        ? (target as SalesQuote).quoteNo
        : (target as SalesOrder).orderNo;
      const decisionText = approved
        ? 'CRM içinde onaylandı'
        : 'CRM içinde revizyon için geri gönderildi';
      value.addTimelineEntry({
        entityId: id,
        type: 'system',
        content: `${entityNo} ${decisionText}. Gerekçe: ${reason.trim()}`,
      });
      return { ok: true, message: `${entityNo} ${decisionText}.${syncWarning}` };
    },

    addPreparation: (form) => {
      const lead = state.users.find((user) => user.id === form.teamLeadUserId);
      const leadTask: TimelineEntry | undefined = lead
        ? {
            id: `tl-${Date.now()}`,
            entityId: form.id,
            type: 'task',
            authorName: activeUser.name,
            authorInitials: activeUser.avatarInitials,
            content: 'Ürün hazırlık talebi için personele atama yapın.',
            dueDate: form.targetDate,
            assignedToUserId: lead.id,
            completed: false,
            createdAt: makeTimestamp().slice(0, 16),
          }
        : undefined;

      setState((prev) => ({
        ...prev,
        preparations: [form, ...prev.preparations],
        timeline: leadTask ? [leadTask, ...prev.timeline] : prev.timeline,
        auditLogs: [
          buildLog(
            'Ürün Hazırlık',
            form.customizationNotes ? 'Yeni Özelleştirme Talebi' : 'Yeni Form',
            form.formNo,
            `${form.orderRef ? `${form.orderRef} siparişi için ` : ''}${form.items.length} ürün kalemi Ürün Hazırlık ekibine yönlendirildi.${lead ? ` Sorumlu: ${lead.name}.` : ''}`
          ),
          ...prev.auditLogs,
        ],
      }));
    },
    updatePreparation: (form) =>
      setState((prev) => {
        const previous = prev.preparations.find((item) => item.id === form.id);
        const completingWork = previous?.status !== 'Sevke Hazır' && form.status === 'Sevke Hazır';
        return {
          ...prev,
          preparations: prev.preparations.map((item) => (item.id === form.id ? form : item)),
          timeline: completingWork
            ? prev.timeline.map((entry) =>
                entry.entityId === form.id &&
                entry.type === 'task' &&
                entry.content === `${form.formNo} ürün hazırlık görevi size atandı.` &&
                !entry.completed
                  ? { ...entry, completed: true }
                  : entry
              )
            : prev.timeline,
          auditLogs: [
            buildLog(
              'Ürün Hazırlık',
              'QC / Durum Güncelleme',
              form.formNo,
              `Hazırlık formu "${form.status}" olarak güncellendi.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),
    assignPreparationStaff: (preparationId, staffUserId) => {
      if (!getModulePermission(activeRole, 'preparation').approve) {
        return { ok: false, message: 'Personel ataması için Ürün Hazırlık yetkilisi olmanız gerekir.' };
      }

      const form = state.preparations.find((item) => item.id === preparationId);
      if (!form) {
        return { ok: false, message: 'Ürün hazırlık kaydı bulunamadı.' };
      }
      if (
        form.teamLeadUserId &&
        form.teamLeadUserId !== activeUser.id &&
        activeUser.departmentId !== 'dept-exec'
      ) {
        return { ok: false, message: 'Bu talebin atamasını yalnızca sorumlu ekip yetkilisi yapabilir.' };
      }

      const staff = getPreparationTeamMembers(state.users, state.roles).find(
        (user) => user.id === staffUserId
      );
      if (!staff) {
        return { ok: false, message: 'Atanacak personel Ürün Hazırlık ekibinde bulunamadı.' };
      }
      if (form.assignedToUserId === staff.id) {
        return { ok: true, message: `${form.formNo} zaten ${staff.name} kullanıcısına atanmış.` };
      }

      const assignedAt = makeTimestamp();
      const updated: PreparationForm = {
        ...form,
        assignedTo: staff.name,
        assignedToUserId: staff.id,
        assignedByUserId: activeUser.id,
        assignedAt,
      };
      const staffTask: TimelineEntry = {
        id: `tl-${Date.now()}`,
        entityId: form.id,
        type: 'task',
        authorName: activeUser.name,
        authorInitials: activeUser.avatarInitials,
        content: `${form.formNo} ürün hazırlık görevi size atandı.`,
        dueDate: form.targetDate,
        assignedToUserId: staff.id,
        completed: false,
        createdAt: assignedAt.slice(0, 16),
      };

      setState((prev) => ({
        ...prev,
        preparations: prev.preparations.map((item) =>
          item.id === form.id ? updated : item
        ),
        timeline: [
          staffTask,
          ...prev.timeline.map((entry) =>
            entry.entityId === form.id &&
            entry.type === 'task' &&
            (entry.assignedToUserId === form.teamLeadUserId ||
              entry.content === `${form.formNo} ürün hazırlık görevi size atandı.`) &&
            !entry.completed
              ? { ...entry, completed: true }
              : entry
          ),
        ],
        auditLogs: [
          buildLog(
            'Ürün Hazırlık',
            'Personele Atama',
            form.formNo,
            `${activeUser.name}, görevi ${staff.name} kullanıcısına atadı.`
          ),
          ...prev.auditLogs,
        ],
      }));

      return { ok: true, message: `${form.formNo} ${staff.name} kullanıcısına atandı.` };
    },

    addShipment: (shipment) =>
      setState((prev) => ({
        ...prev,
        shipments: [shipment, ...prev.shipments],
        auditLogs: [
          buildLog(
            'Ürün Sevkiyat',
            'Sevkiyat Oluşturuldu',
            shipment.shipmentNo,
            `${shipment.sourceWarehouse} çıkışı • İrsaliye: ${shipment.waybillNo} (${shipment.vehiclePlate}).`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateShipment: (shipment) =>
      setState((prev) => ({
        ...prev,
        shipments: prev.shipments.map((s) => (s.id === shipment.id ? shipment : s)),
        auditLogs: [
          buildLog(
            'Ürün Sevkiyat',
            'Durum Güncelleme',
            shipment.shipmentNo,
            `Sevkiyat durumu "${shipment.status}" olarak güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    addStartup: (startup) =>
      setState((prev) => ({
        ...prev,
        startups: [startup, ...prev.startups],
        auditLogs: [
          buildLog(
            'Startup (Devreye Alma)',
            'Yeni Startup',
            startup.startupNo,
            `${startup.serviceMovement} • ${startup.serialNumbers.length} cihaz için devreye alma kaydı açıldı.`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateStartup: (startup) =>
      setState((prev) => ({
        ...prev,
        startups: prev.startups.map((s) => (s.id === startup.id ? startup : s)),
        auditLogs: [
          buildLog(
            'Startup (Devreye Alma)',
            'Ölçüm / Durum',
            startup.startupNo,
            `Devreye alma kaydı "${startup.status}" olarak güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    addMaintenanceQuote: (quote) =>
      setState((prev) => ({
        ...prev,
        maintenanceQuotes: [quote, ...prev.maintenanceQuotes],
        auditLogs: [
          buildLog(
            'Bakım & Garanti',
            'Yeni Teklif',
            quote.quoteNo,
            `${quote.slaTier} SLA • ${quote.type} (+${quote.extensionYears} yıl) oluşturuldu.`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateMaintenanceQuote: (quote) =>
      setState((prev) => ({
        ...prev,
        maintenanceQuotes: prev.maintenanceQuotes.map((q) => (q.id === quote.id ? quote : q)),
        auditLogs: [
          buildLog(
            'Bakım & Garanti',
            'Durum Güncelleme',
            quote.quoteNo,
            `Bakım/Garanti teklifi "${quote.status}" olarak güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    addInvoice: (invoice) =>
      setState((prev) => ({
        ...prev,
        invoices: [invoice, ...prev.invoices],
        auditLogs: [
          buildLog(
            'Fatura & Tahsilat',
            'Yeni e-Fatura',
            invoice.invoiceNo,
            `${invoice.invoiceType} (${invoice.sourceRef}) oluşturuldu.`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateInvoice: (invoice) =>
      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) => (inv.id === invoice.id ? invoice : inv)),
        auditLogs: [
          buildLog(
            'Fatura & Tahsilat',
            'Onay / Tahsilat',
            invoice.invoiceNo,
            `Fatura durumu "${invoice.status}" olarak güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    addCustomStage: (stage) =>
      setState((prev) => ({
        ...prev,
        customStages: [...prev.customStages, stage],
        auditLogs: [
          buildLog(
            'Süreç Hattı',
            'Yeni Aşama Eklendi',
            stage.label,
            `Kullanıcı tanımlı yeni Kanban aşaması "${stage.label}" eklendi.`
          ),
          ...prev.auditLogs,
        ],
      })),
    addCustomProcess: (item) =>
      setState((prev) => ({
        ...prev,
        customProcesses: [item, ...prev.customProcesses],
        auditLogs: [
          buildLog(
            'Süreç Hattı',
            'Yeni Süreç Kaydı',
            item.docNo,
            `"${item.title}" süreci oluşturuldu (Sorumlu: ${item.ownerName}).`
          ),
          ...prev.auditLogs,
        ],
      })),
    updateCustomProcess: (item) =>
      setState((prev) => ({
        ...prev,
        customProcesses: prev.customProcesses.map((cp) => (cp.id === item.id ? item : cp)),
        auditLogs: [
          buildLog(
            'Süreç Hattı',
            'Süreç Güncellendi',
            item.docNo,
            `"${item.title}" → Durum: ${item.status}, Aşama: ${item.stageId}, Sorumlu: ${item.ownerName}`
          ),
          ...prev.auditLogs,
        ],
      })),
    deleteCustomProcess: (id) =>
      setState((prev) => {
        const target = prev.customProcesses.find((cp) => cp.id === id);
        return {
          ...prev,
          customProcesses: prev.customProcesses.filter((cp) => cp.id !== id),
          auditLogs: [
            buildLog(
              'Süreç Hattı',
              'Süreç Silindi',
              target?.docNo ?? id,
              `"${target?.title ?? id}" özel süreci silindi.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),

    addTimelineEntry: (entry) => {
      const full: TimelineEntry = {
        ...entry,
        id: `tl-${Date.now()}`,
        authorName: activeUser.name,
        authorInitials: activeUser.avatarInitials,
        createdAt: makeTimestamp().slice(0, 16),
      };
      setState((prev) => ({
        ...prev,
        timeline: [full, ...prev.timeline],
        auditLogs: [
          buildLog(
            'Zaman Çizelgesi',
            entry.type === 'task' ? 'Görev Planlandı' : 'Yorum Eklendi',
            entry.entityId,
            entry.content
          ),
          ...prev.auditLogs,
        ],
      }));
    },
    toggleTimelineTask: (entryId) =>
      setState((prev) => ({
        ...prev,
        timeline: prev.timeline.map((t) =>
          t.id === entryId ? { ...t, completed: !t.completed } : t
        ),
      })),
    markNotificationsRead: (notificationIds) => {
      if (notificationIds.length === 0) return;
      const readAt = makeTimestamp();
      setState((prev) => {
        const userReadNotifications = {
          ...(prev.readNotificationsByUser?.[activeUser.id] ?? {}),
        };
        for (const notificationId of notificationIds) {
          userReadNotifications[notificationId] = readAt;
        }
        return {
          ...prev,
          readNotificationsByUser: {
            ...(prev.readNotificationsByUser ?? {}),
            [activeUser.id]: userReadNotifications,
          },
        };
      });
    },
    toggleAutomationRule: (ruleId) =>
      setState((prev) => {
        const rule = prev.automationRules.find((r) => r.id === ruleId);
        return {
          ...prev,
          automationRules: prev.automationRules.map((r) =>
            r.id === ruleId ? { ...r, enabled: !r.enabled } : r
          ),
          auditLogs: [
            buildLog(
              'Otomasyon',
              rule?.enabled ? 'Robot Pasife Alındı' : 'Robot Aktif Edildi',
              rule?.title ?? ruleId,
              `Otomasyon kuralı durumu değiştirildi.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),
    addAutomationRule: (rule) =>
      setState((prev) => ({
        ...prev,
        automationRules: [...prev.automationRules, { ...rule, id: `ar-${Date.now()}` }],
        auditLogs: [
          buildLog(
            'Otomasyon',
            'Yeni Robot Eklendi',
            rule.title,
            `${rule.stage} aşamasına yeni ${rule.kind} eklendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    updateDepartment: (dept) =>
      setState((prev) => ({
        ...prev,
        departments: prev.departments.map((d) => (d.id === dept.id ? dept : d)),
        auditLogs: [
          buildLog(
            'Organizasyon',
            'Bölüm Kuralı Güncellendi',
            `${dept.code} - ${dept.name}`,
            `Görünürlük algoritması ve hiyerarşi ayarları güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),
    addDepartment: (dept) =>
      setState((prev) => ({
        ...prev,
        departments: [...prev.departments, dept],
        auditLogs: [
          buildLog(
            'Organizasyon',
            'Yeni Bölüm',
            `${dept.code} - ${dept.name}`,
            'Organizasyon şemasına yeni kurumsal bölüm eklendi.'
          ),
          ...prev.auditLogs,
        ],
      })),

    updateRoleModulePerm: (roleId, moduleId, key, val) =>
      setState((prev) => {
        const role = prev.roles.find((r) => r.id === roleId);
        return {
          ...prev,
          roles: prev.roles.map((r) =>
            r.id === roleId
              ? {
                  ...r,
                  modulePermissions: {
                    ...r.modulePermissions,
                    [moduleId]: {
                      ...r.modulePermissions[moduleId],
                      [key]: val,
                    },
                  },
                }
              : r
          ),
          auditLogs: [
            buildLog(
              'Yetkilendirme',
              'Modül Yetkisi',
              role?.name ?? roleId,
              `${moduleId}.${key} = ${val ? 'Açık' : 'Kapalı'}`
            ),
            ...prev.auditLogs,
          ],
        };
      }),

    updateRoleFieldPerm: (roleId, field, access) =>
      setState((prev) => {
        const role = prev.roles.find((r) => r.id === roleId);
        return {
          ...prev,
          roles: prev.roles.map((r) =>
            r.id === roleId
              ? {
                  ...r,
                  fieldPermissions: {
                    ...r.fieldPermissions,
                    [field]: access,
                  },
                }
              : r
          ),
          auditLogs: [
            buildLog(
              'Yetkilendirme',
              'Alan Yetkisi',
              role?.name ?? roleId,
              `${field} alanı "${access}" seviyesine getirildi.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),

    updateUserAssignment: (userId, departmentId, roleId) =>
      setState((prev) => {
        const u = prev.users.find((x) => x.id === userId);
        return {
          ...prev,
          users: prev.users.map((usr) =>
            usr.id === userId ? { ...usr, departmentId, roleId } : usr
          ),
          auditLogs: [
            buildLog(
              'Organizasyon',
              'Kullanıcı Ataması',
              u?.name ?? userId,
              `Bölüm ve rol ataması güncellendi.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),

    addUser: (user) =>
      setState((prev) => ({
        ...prev,
        users: [...prev.users, user],
        auditLogs: [
          buildLog(
            'Organizasyon',
            'Yeni Kullanıcı Eklendi',
            user.name,
            `${user.title} (${user.salesRepCode || 'Kod Yok'}) sisteme eklendi ve sorumlu atama listelerine açıldı.`
          ),
          ...prev.auditLogs,
        ],
      })),

    updateUser: (user) =>
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === user.id ? user : u)),
        auditLogs: [
          buildLog(
            'Organizasyon',
            'Kullanıcı Güncellendi',
            user.name,
            `${user.title} (${user.salesRepCode || '—'}) profil bilgileri güncellendi.`
          ),
          ...prev.auditLogs,
        ],
      })),

    deleteUser: (userId) =>
      setState((prev) => {
        if (prev.users.length <= 1 || prev.activeUserId === userId) return prev;
        const target = prev.users.find((u) => u.id === userId);
        return {
          ...prev,
          users: prev.users.filter((u) => u.id !== userId),
          auditLogs: [
            buildLog(
              'Organizasyon',
              'Kullanıcı Silindi',
              target?.name ?? userId,
              `Kullanıcı organizasyondan kaldırıldı.`
            ),
            ...prev.auditLogs,
          ],
        };
      }),

    updateSystemSettings: (settings) =>
      setState((prev) => ({
        ...prev,
        systemSettings: settings,
        auditLogs: [
          buildLog(
            'Sistem Ayarları',
            'Konfigürasyon Güncellendi',
            'Sistem & Şablonlar',
            `Kurlar (USD=${settings.exchangeRates.USD}, EUR=${settings.exchangeRates.EUR}), ${settings.customFields.length} özel alan ve ${settings.templates.length} belge şablonu kaydedildi.`
          ),
          ...prev.auditLogs,
        ],
      })),
  };

  return <CRMContext.Provider value={value}>{children}</CRMContext.Provider>;
};

export function useCRM() {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error('useCRM must be used within CRMProvider');
  return ctx;
}
