export type ModuleKey =
  | 'org'
  | 'dashboard'
  | 'opportunities'
  | 'quotes'
  | 'orders'
  | 'customers'
  | 'products'
  | 'warehouse'
  | 'shipment'
  | 'service'
  | 'finance'
  | 'settings';

export type FieldAccess = 'hidden' | 'read' | 'edit';

export type FieldKey =
  | 'unitPrice'
  | 'discount'
  | 'costMargin'
  | 'shippingAddress'
  | 'serialNumbers'
  | 'warrantyTerms'
  | 'invoiceApproval'
  | 'customerFinancials';

export interface ModulePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  approve: boolean;
}

export interface LookupOption {
  id: string;
  code: string;
  label: string;
  color?: string;
  active: boolean;
}

export type LookupCategoryKey =
  | 'groupTypes'
  | 'jobTypes'
  | 'gradeLevels'
  | 'responsibilityCenters'
  | 'orgStatuses';

export interface LookupCategoryMeta {
  key: LookupCategoryKey;
  title: string;
  description: string;
}

export interface CustomFieldEntry {
  id: string;
  key: string;
  value: string;
}

export interface OrgGroup {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  groupType: string; // Dynamic lookup: groupTypes
  status: string; // Dynamic lookup: orgStatuses
  responsibilityCenter: string; // Dynamic lookup: responsibilityCenters
  defaultJobType: string; // Dynamic lookup: jobTypes
  supervisorUserId?: string;
  canViewSubGroups: boolean;
  visibleGroupIds: string[];
  description: string;
  customFields: CustomFieldEntry[];
  sortOrder: number;
}

export interface OrgUser {
  id: string;
  name: string;
  title: string;
  gradeLevel: string; // Dynamic lookup: gradeLevels
  isSupervisor: boolean;
  salesRepCode?: string;
  email: string;
  phone?: string;
  groupId: string;
  roleId: string;
  active: boolean;
  avatarInitials: string;
}

export interface OrgRole {
  id: string;
  name: string;
  groupId: string;
  description: string;
  modulePermissions: Record<ModuleKey, ModulePermission>;
  fieldPermissions: Record<FieldKey, FieldAccess>;
}

export interface OrgState {
  organizationTitle: string;
  groups: OrgGroup[];
  users: OrgUser[];
  roles: OrgRole[];
  lookups: Record<LookupCategoryKey, LookupOption[]>;
  activeUserId: string;
}
