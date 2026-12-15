import {
  Department,
  FieldAccess,
  FieldKey,
  ModuleId,
  ModulePermission,
  Role,
  User,
} from '../types/crm';

export const MODULE_LABELS: Record<ModuleId, string> = {
  kpi: 'KPI & Yönetici Paneli',
  pipeline: 'Süreç Hattı (Kanban)',
  opportunities: 'Fırsatlar',
  quotes: 'Verilen Teklifler',
  orders: 'Alınan Siparişler & Depo Sevk',
  customers: 'Cariler & Sevk Adresleri',
  products: 'Ürün & Fiyat Kataloğu',
  devices: 'Cihaz Sicil & Garanti',
  warehouseTransfer: 'Depolar Arası Sevk',
  preparation: 'Ürün Hazırlık Formu',
  shipment: 'Ürün Sevkiyat',
  startup: 'Startup & Teknik Servis İş Emri',
  maintenance: 'Planlı Bakım & Garanti Uzatma',
  invoices: 'Fatura & Tahsilat',
  ledgers: 'Cari & Stok Föyleri',
  automation: 'Otomasyon Kuralları (Robotlar)',
  audit: 'Sistem İşlem Logları',
  settings: 'Sistem Ayarları, Özel Alan & Şablonlar',
  org: 'Organizasyon & Yetki Yönetimi',
  approvals: 'Onay Merkezi',
  calendar: 'Takvim & Saha Planlama',
  reports: 'Kurumsal Raporlama Merkezi',
};

export const FIELD_LABELS: Record<FieldKey, { label: string; description: string }> = {
  unitPrice: {
    label: 'Birim Fiyat & Tutarlar',
    description: 'Ürün liste fiyatı, teklif tutarı ve satır toplamları',
  },
  discount: {
    label: 'İskonto Oranı (%)',
    description: 'Müşteri özel iskonto oranları ve indirim tutarları',
  },
  costMargin: {
    label: 'Maliyet & Kâr Marjı',
    description: 'Ürün alış/üretim maliyeti ve brüt kârlılık göstergeleri',
  },
  shippingAddress: {
    label: 'Sevk Adresi & Lojistik',
    description: 'Teslimat lokasyonu, yetkili kişi ve nakliye bilgileri',
  },
  serialNumbers: {
    label: 'Seri No & Teknik Ölçüm',
    description: 'Cihaz seri numaraları, QC kontrol ve startup ölçüm verileri',
  },
  warrantyTerms: {
    label: 'Garanti & Bakım Şartları',
    description: 'Garanti bitiş tarihi, uzatma süresi ve bakım periyodu',
  },
  invoiceApproval: {
    label: 'Fatura Onay & Tahsilat',
    description: 'Fatura kesme, onaylama ve ödeme durumu güncelleme',
  },
  customerFinancials: {
    label: 'Cari Risk & Bakiye',
    description: 'Müşteri kredi limiti, açık bakiye ve finansal özet',
  },
};

/**
 * Recursively collects all descendant department IDs for a given department.
 */
export function getDescendantDepartmentIds(
  departmentId: string,
  departments: Department[],
  visited = new Set<string>()
): string[] {
  if (visited.has(departmentId)) return [];
  visited.add(departmentId);

  const children = departments.filter((d) => d.parentId === departmentId);
  const result: string[] = [];
  for (const child of children) {
    result.push(child.id);
    result.push(...getDescendantDepartmentIds(child.id, departments, visited));
  }
  return result;
}

/**
 * Computes the complete set of department IDs whose records a user can view,
 * based on the organization hierarchy algorithm:
 * 1. User's own department
 * 2. Descendant departments (if canViewSubDepartments === true)
 * 3. Explicitly granted cross-department visibility (visibleDepartmentIds)
 */
export function getVisibleDepartmentIds(
  user: User,
  departments: Department[]
): Set<string> {
  const dept = departments.find((d) => d.id === user.departmentId);
  const visible = new Set<string>();
  if (!dept) return visible;

  visible.add(dept.id);

  if (dept.canViewSubDepartments) {
    for (const subId of getDescendantDepartmentIds(dept.id, departments)) {
      visible.add(subId);
    }
  }

  for (const explicitId of dept.visibleDepartmentIds) {
    visible.add(explicitId);
  }

  return visible;
}

export function canViewDepartmentRecord(
  user: User,
  recordDepartmentId: string,
  departments: Department[]
): boolean {
  const visible = getVisibleDepartmentIds(user, departments);
  return visible.has(recordDepartmentId);
}

export function getModulePermission(
  role: Role | undefined,
  moduleId: ModuleId
): ModulePermission {
  if (!role) {
    return { view: false, create: false, edit: false, approve: false };
  }
  const legacyPermissions = role.modulePermissions;
  if (moduleId === 'approvals' && !legacyPermissions.approvals) {
    const approve = !!legacyPermissions.quotes?.approve || !!legacyPermissions.orders?.approve;
    return { view: approve, create: false, edit: false, approve };
  }
  if (moduleId === 'calendar' && !legacyPermissions.calendar) {
    return {
      view: !!(
        legacyPermissions.pipeline?.view ||
        legacyPermissions.startup?.view ||
        legacyPermissions.maintenance?.view ||
        legacyPermissions.invoices?.view
      ),
      create: false,
      edit: false,
      approve: /yönetim|müdür|direktör|finans|admin/i.test(role.name),
    };
  }
  if (moduleId === 'reports' && !legacyPermissions.reports) {
    return {
      view: !!(
        legacyPermissions.kpi?.view ||
        legacyPermissions.quotes?.view ||
        legacyPermissions.startup?.view ||
        legacyPermissions.invoices?.view
      ),
      create: false,
      edit: false,
      approve: /yönetim|müdür|direktör|finans|admin/i.test(role.name),
    };
  }
  return role.modulePermissions[moduleId] ?? {
    view: false,
    create: false,
    edit: false,
    approve: false,
  };
}

export function getFieldAccess(role: Role | undefined, field: FieldKey): FieldAccess {
  if (!role) return 'hidden';
  return role.fieldPermissions[field] ?? 'hidden';
}

export function formatCurrencyTRY(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function calcLineTotals(
  items: {
    quantity: number;
    unitPrice: number;
    currency?: 'TRY' | 'USD' | 'EUR' | 'GBP';
    exchangeRate?: number;
    discountPercent: number;
    discount2Percent?: number;
    vatRate: number;
  }[]
) {
  let subTotal = 0;
  let discountTotal = 0;
  let vatTotal = 0;

  for (const item of items) {
    const rate =
      item.exchangeRate ??
      (item.currency === 'USD'
        ? 35.4
        : item.currency === 'EUR'
          ? 38.2
          : item.currency === 'GBP'
            ? 44.8
            : 1);
    const gross = item.quantity * item.unitPrice * rate;
    const afterDisc1 = gross * (1 - item.discountPercent / 100);
    const afterDisc2 = afterDisc1 * (1 - (item.discount2Percent ?? 0) / 100);
    const disc = gross - afterDisc2;
    const vat = afterDisc2 * (item.vatRate / 100);
    subTotal += gross;
    discountTotal += disc;
    vatTotal += vat;
  }

  return {
    subTotal,
    discountTotal,
    netTotal: subTotal - discountTotal,
    vatTotal,
    grandTotal: subTotal - discountTotal + vatTotal,
  };
}
