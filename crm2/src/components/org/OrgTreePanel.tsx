import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  FolderPlus,
  GitBranch,
  Layers,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { getDescendantGroupIds, getGroupPath, useOrg } from '../../context/OrgContext';
import { OrgGroup } from '../../types/org';

export const OrgTreePanel: React.FC = () => {
  const { state, addGroup, updateGroup, deleteGroup } = useOrg();

  const [selectedGroupId, setSelectedGroupId] = useState<string>(state.groups[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Add Group / Subgroup Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newParentId, setNewParentId] = useState<string | null>(null);
  const [newGroupType, setNewGroupType] = useState(
    state.lookups.groupTypes.find((x) => x.active)?.label ?? 'Alt Grup'
  );
  const [newJobType, setNewJobType] = useState(
    state.lookups.jobTypes.find((x) => x.active)?.label ?? ''
  );
  const [newRespCenter, setNewRespCenter] = useState(
    state.lookups.responsibilityCenters.find((x) => x.active)?.label ?? ''
  );
  const [newDesc, setNewDesc] = useState('');

  // Custom field quick-add state
  const [cfKey, setCfKey] = useState('');
  const [cfVal, setCfVal] = useState('');

  const selectedGroup =
    state.groups.find((g) => g.id === selectedGroupId) ?? state.groups[0] ?? null;

  const activeGroupTypes = useMemo(
    () => state.lookups.groupTypes.filter((o) => o.active),
    [state.lookups.groupTypes]
  );
  const activeJobTypes = useMemo(
    () => state.lookups.jobTypes.filter((o) => o.active),
    [state.lookups.jobTypes]
  );
  const activeRespCenters = useMemo(
    () => state.lookups.responsibilityCenters.filter((o) => o.active),
    [state.lookups.responsibilityCenters]
  );
  const activeStatuses = useMemo(
    () => state.lookups.orgStatuses.filter((o) => o.active),
    [state.lookups.orgStatuses]
  );

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openAddModal = (parentId: string | null) => {
    setNewParentId(parentId);
    setNewName('');
    setNewCode('');
    setNewGroupType(parentId ? 'Alt Grup' : activeGroupTypes[0]?.label ?? 'Departman');
    setNewJobType(activeJobTypes[0]?.label ?? '');
    setNewRespCenter(activeRespCenters[0]?.label ?? '');
    setNewDesc('');
    setModalOpen(true);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCode.trim()) return;
    const created = addGroup({
      code: newCode.trim().toUpperCase().slice(0, 8),
      name: newName.trim(),
      parentId: newParentId,
      groupType: newGroupType,
      status: activeStatuses[0]?.label ?? 'Aktif',
      responsibilityCenter: newRespCenter,
      defaultJobType: newJobType,
      canViewSubGroups: true,
      visibleGroupIds: [],
      description: newDesc.trim() || 'Özel tanımlı organizasyon grubu',
      customFields: [],
    });
    if (newParentId) {
      setCollapsedIds((prev) => ({ ...prev, [newParentId]: false }));
    }
    setSelectedGroupId(created.id);
    setModalOpen(false);
    setErrorBanner(null);
  };

  const handleDeleteSelected = () => {
    if (!selectedGroup) return;
    const res = deleteGroup(selectedGroup.id);
    if (!res.ok) {
      setErrorBanner(res.reason ?? 'Grup silinemedi.');
      return;
    }
    setErrorBanner(null);
    const next = state.groups.find((g) => g.id !== selectedGroup.id);
    setSelectedGroupId(next?.id ?? '');
  };

  const computeEffectiveVisibility = (group: OrgGroup): string[] => {
    const set = new Set<string>([group.id]);
    if (group.canViewSubGroups) {
      for (const subId of getDescendantGroupIds(group.id, state.groups)) {
        set.add(subId);
      }
    }
    for (const vid of group.visibleGroupIds) set.add(vid);
    return Array.from(set);
  };

  const toggleCrossVisibility = (group: OrgGroup, targetId: string) => {
    const exists = group.visibleGroupIds.includes(targetId);
    const next = exists
      ? group.visibleGroupIds.filter((id) => id !== targetId)
      : [...group.visibleGroupIds, targetId];
    updateGroup({ ...group, visibleGroupIds: next });
  };

  const handleAddCustomField = () => {
    if (!selectedGroup || !cfKey.trim()) return;
    updateGroup({
      ...selectedGroup,
      customFields: [
        ...selectedGroup.customFields,
        { id: `cf-${Date.now()}`, key: cfKey.trim(), value: cfVal.trim() },
      ],
    });
    setCfKey('');
    setCfVal('');
  };

  const handleRemoveCustomField = (fieldId: string) => {
    if (!selectedGroup) return;
    updateGroup({
      ...selectedGroup,
      customFields: selectedGroup.customFields.filter((f) => f.id !== fieldId),
    });
  };

  const matchingIds = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    if (!q) return null;
    const matched = new Set<string>();
    for (const g of state.groups) {
      if (
        g.name.toLocaleLowerCase('tr-TR').includes(q) ||
        g.code.toLocaleLowerCase('tr-TR').includes(q) ||
        g.groupType.toLocaleLowerCase('tr-TR').includes(q)
      ) {
        matched.add(g.id);
        for (const anc of getGroupPath(g.id, state.groups)) {
          matched.add(anc.id);
        }
      }
    }
    return matched;
  }, [search, state.groups]);

  const renderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = state.groups
      .filter((g) => g.parentId === parentId)
      .filter((g) => !matchingIds || matchingIds.has(g.id))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    return children.map((group) => {
      const subGroups = state.groups.filter((g) => g.parentId === group.id);
      const hasChildren = subGroups.length > 0;
      const isCollapsed = !!collapsedIds[group.id] && !search.trim();
      const isSelected = selectedGroup?.id === group.id;
      const directUsers = state.users.filter((u) => u.groupId === group.id).length;
      const descIds = getDescendantGroupIds(group.id, state.groups);
      const totalUsers =
        directUsers + state.users.filter((u) => descIds.includes(u.groupId)).length;

      return (
        <div key={group.id}>
          <div
            style={{ paddingLeft: `${8 + depth * 18}px` }}
            className={`group flex items-center justify-between gap-1.5 pr-2 py-2 rounded-lg mb-1 border transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            onClick={() => {
              setSelectedGroupId(group.id);
              setErrorBanner(null);
            }}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (hasChildren) toggleCollapse(group.id);
                }}
                className={`w-5 h-5 flex items-center justify-center rounded ${
                  hasChildren ? 'hover:bg-black/10' : 'opacity-30 cursor-default'
                }`}
              >
                {hasChildren ? (
                  isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )
                ) : (
                  <GitBranch className="w-3 h-3" />
                )}
              </button>

              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                  isSelected ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {group.code}
              </span>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{group.name}</div>
                <div
                  className={`text-[10px] truncate ${
                    isSelected ? 'text-blue-200' : 'text-slate-400'
                  }`}
                >
                  {group.groupType} • {totalUsers} kişi
                  {hasChildren ? ` • ${subGroups.length} alt grup` : ''}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openAddModal(group.id);
              }}
              title="Bu grubun altına yeni alt grup ekle"
              className={`p-1 rounded transition-opacity ${
                isSelected
                  ? 'text-blue-200 hover:bg-white/15 hover:text-white'
                  : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-200 hover:text-slate-700'
              }`}
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {hasChildren && !isCollapsed && renderTree(group.id, depth + 1)}
        </div>
      );
    });
  };

  const selectedPath = selectedGroup ? getGroupPath(selectedGroup.id, state.groups) : [];
  const directSubGroups = selectedGroup
    ? state.groups.filter((g) => g.parentId === selectedGroup.id)
    : [];
  const directMembers = selectedGroup
    ? state.users.filter((u) => u.groupId === selectedGroup.id)
    : [];
  const invalidParentIds = useMemo(() => {
    if (!selectedGroup) return new Set<string>();
    return new Set([selectedGroup.id, ...getDescendantGroupIds(selectedGroup.id, state.groups)]);
  }, [selectedGroup, state.groups]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Organizasyon & Alt Gruplar</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Sınırsız derinlikte organizasyon ağacı kurun, alt grupları düzenleyin ve görünürlük kurallarını yönetin.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => openAddModal(null)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Ana Grup Ekle
          </button>
          {selectedGroup && (
            <button
              onClick={() => openAddModal(selectedGroup.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0056A4] text-white hover:bg-[#004482] shadow-xs"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Seçiliye Alt Grup Ekle
            </button>
          )}
        </div>
      </div>

      {errorBanner && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          <span>{errorBanner}</span>
          <button onClick={() => setErrorBanner(null)} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Split Layout: Left Tree / Right Detail Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Organization Tree */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Grup adı, kodu veya tipi ara..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4] focus:bg-white"
            />
          </div>

          <div className="max-h-[680px] overflow-y-auto pr-1">{renderTree(null, 0)}</div>
        </div>

        {/* Right: Selected Group Editor */}
        <div className="lg:col-span-7 space-y-4">
          {selectedGroup ? (
            <>
              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 space-y-4">
                {/* Breadcrumb & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <Layers className="w-3.5 h-3.5 text-[#0056A4]" />
                    {selectedPath.map((node, idx) => (
                      <React.Fragment key={node.id}>
                        {idx > 0 && <span className="text-slate-300">/</span>}
                        <button
                          onClick={() => setSelectedGroupId(node.id)}
                          className={`hover:text-[#0056A4] ${
                            idx === selectedPath.length - 1
                              ? 'font-semibold text-slate-900'
                              : ''
                          }`}
                        >
                          {node.name}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <button
                    onClick={handleDeleteSelected}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Grubu Sil
                  </button>
                </div>

                {/* Core Editable Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Grup Kodu
                    </label>
                    <input
                      value={selectedGroup.code}
                      onChange={(e) =>
                        updateGroup({
                          ...selectedGroup,
                          code: e.target.value.toUpperCase().slice(0, 8),
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
                    />
                  </div>

                  <div className="sm:col-span-9">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Grup / Alt Grup Adı
                    </label>
                    <input
                      value={selectedGroup.name}
                      onChange={(e) => updateGroup({ ...selectedGroup, name: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Bağlı Olduğu Üst Grup
                    </label>
                    <select
                      value={selectedGroup.parentId ?? ''}
                      onChange={(e) =>
                        updateGroup({
                          ...selectedGroup,
                          parentId: e.target.value || null,
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0056A4]"
                    >
                      <option value="">— Ana (Kök) Grup —</option>
                      {state.groups
                        .filter((g) => !invalidParentIds.has(g.id))
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            [{g.code}] {g.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Grup Tipi <span className="text-slate-400 font-normal">(Dinamik)</span>
                    </label>
                    <select
                      value={selectedGroup.groupType}
                      onChange={(e) =>
                        updateGroup({ ...selectedGroup, groupType: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0056A4]"
                    >
                      {activeGroupTypes.map((opt) => (
                        <option key={opt.id} value={opt.label}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Varsayılan İş Tipi{' '}
                      <span className="text-slate-400 font-normal">(Dinamik)</span>
                    </label>
                    <select
                      value={selectedGroup.defaultJobType}
                      onChange={(e) =>
                        updateGroup({ ...selectedGroup, defaultJobType: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0056A4]"
                    >
                      <option value="">Seçiniz...</option>
                      {activeJobTypes.map((opt) => (
                        <option key={opt.id} value={opt.label}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Sorumluluk Merkezi{' '}
                      <span className="text-slate-400 font-normal">(Dinamik)</span>
                    </label>
                    <select
                      value={selectedGroup.responsibilityCenter}
                      onChange={(e) =>
                        updateGroup({ ...selectedGroup, responsibilityCenter: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0056A4]"
                    >
                      <option value="">Seçiniz...</option>
                      {activeRespCenters.map((opt) => (
                        <option key={opt.id} value={opt.label}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Grup Yöneticisi / Sorumlusu
                    </label>
                    <select
                      value={selectedGroup.supervisorUserId ?? ''}
                      onChange={(e) =>
                        updateGroup({
                          ...selectedGroup,
                          supervisorUserId: e.target.value || undefined,
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0056A4]"
                    >
                      <option value="">Atanmadı</option>
                      {state.users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.title})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Durum <span className="text-slate-400 font-normal">(Dinamik)</span>
                    </label>
                    <select
                      value={selectedGroup.status}
                      onChange={(e) => updateGroup({ ...selectedGroup, status: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0056A4]"
                    >
                      {activeStatuses.map((opt) => (
                        <option key={opt.id} value={opt.label}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-12">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Açıklama
                    </label>
                    <textarea
                      rows={2}
                      value={selectedGroup.description}
                      onChange={(e) =>
                        updateGroup({ ...selectedGroup, description: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
                    />
                  </div>
                </div>

                {/* Visibility & Sub-group Rules */}
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                      <Eye className="w-4 h-4 text-[#0056A4]" />
                      <span>Veri Görünürlük Kuralları</span>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedGroup.canViewSubGroups}
                        onChange={(e) =>
                          updateGroup({
                            ...selectedGroup,
                            canViewSubGroups: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-[#0056A4]"
                      />
                      <span>Alt grupların kayıtlarını otomatik görsün</span>
                    </label>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-500 mb-2">
                      Çapraz Görünürlük (Bu grubun ayrıca görebileceği diğer gruplar):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {state.groups
                        .filter((g) => g.id !== selectedGroup.id)
                        .map((g) => {
                          const checked = selectedGroup.visibleGroupIds.includes(g.id);
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => toggleCrossVisibility(selectedGroup, g.id)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                                checked
                                  ? 'bg-[#0056A4] text-white border-[#0056A4]'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {g.code} — {g.name}
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-800">Etkin Görünürlük: </span>
                    {computeEffectiveVisibility(selectedGroup)
                      .map((id) => state.groups.find((g) => g.id === id)?.code)
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                </div>

                {/* Custom Dynamic Attributes */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-800">
                    Özel Parametreler / Alanlar
                  </div>
                  {selectedGroup.customFields.length > 0 && (
                    <div className="space-y-1.5">
                      {selectedGroup.customFields.map((cf) => (
                        <div
                          key={cf.id}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 rounded-md border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-700">{cf.key}:</span>{' '}
                            <span className="text-slate-600">{cf.value}</span>
                          </div>
                          <button
                            onClick={() => handleRemoveCustomField(cf.id)}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap sm:flex-nowrap gap-2">
                    <input
                      value={cfKey}
                      onChange={(e) => setCfKey(e.target.value)}
                      placeholder="Alan adı (ör. Bölge, Depo Kodu)"
                      className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0056A4]"
                    />
                    <input
                      value={cfVal}
                      onChange={(e) => setCfVal(e.target.value)}
                      placeholder="Değer"
                      className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0056A4]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomField}
                      className="px-3 py-1.5 rounded-md text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900"
                    >
                      Ekle
                    </button>
                  </div>
                </div>
              </div>

              {/* Direct Subgroups & Direct Members Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-800">
                      Alt Gruplar ({directSubGroups.length})
                    </div>
                    <button
                      onClick={() => openAddModal(selectedGroup.id)}
                      className="text-[11px] font-semibold text-[#0056A4] hover:underline"
                    >
                      + Alt Grup Ekle
                    </button>
                  </div>
                  {directSubGroups.length === 0 ? (
                    <div className="text-xs text-slate-400 py-3 text-center">
                      Bu gruba bağlı alt grup yok.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {directSubGroups.map((sg) => (
                        <button
                          key={sg.id}
                          onClick={() => setSelectedGroupId(sg.id)}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left text-xs"
                        >
                          <span className="font-semibold text-slate-800 truncate">
                            <span className="font-mono text-[10px] text-slate-500 mr-1.5">
                              {sg.code}
                            </span>
                            {sg.name}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                            {sg.groupType}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Users className="w-3.5 h-3.5 text-[#0056A4]" />
                    <span>Grup Üyeleri ({directMembers.length})</span>
                  </div>
                  {directMembers.length === 0 ? (
                    <div className="text-xs text-slate-400 py-3 text-center">
                      Bu grupta doğrudan kullanıcı yok.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {directMembers.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-[#0B1F3A] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                              {u.avatarInitials}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-800 truncate">{u.name}</div>
                              <div className="text-[10px] text-slate-500 truncate">{u.title}</div>
                            </div>
                          </div>
                          {u.isSupervisor && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                              Yönetici
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Soldaki ağaçtan bir organizasyon veya alt grup seçin.
            </div>
          )}
        </div>
      </div>

      {/* Create Group / Subgroup Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {newParentId ? 'Yeni Alt Grup Oluştur' : 'Yeni Ana Grup Oluştur'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="p-5 space-y-3.5">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Grup Kodu *
                  </label>
                  <input
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="Örn: MRK"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
                  />
                </div>
                <div className="col-span-8">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Grup Adı *
                  </label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Örn: Saha Satış Ekibi"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Üst Grup
                  </label>
                  <select
                    value={newParentId ?? ''}
                    onChange={(e) => setNewParentId(e.target.value || null)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">— Ana (Kök) Grup —</option>
                    {state.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        [{g.code}] {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Grup Tipi
                  </label>
                  <select
                    value={newGroupType}
                    onChange={(e) => setNewGroupType(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {activeGroupTypes.map((opt) => (
                      <option key={opt.id} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Varsayılan İş Tipi
                  </label>
                  <select
                    value={newJobType}
                    onChange={(e) => setNewJobType(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">Seçiniz...</option>
                    {activeJobTypes.map((opt) => (
                      <option key={opt.id} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Sorumluluk Merkezi
                  </label>
                  <select
                    value={newRespCenter}
                    onChange={(e) => setNewRespCenter(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">Seçiniz...</option>
                    {activeRespCenters.map((opt) => (
                      <option key={opt.id} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Açıklama
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Grubun sorumluluk alanı..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0056A4] text-white hover:bg-[#004482]"
                >
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
