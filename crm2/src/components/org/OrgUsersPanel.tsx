import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import { getDescendantGroupIds, useOrg } from '../../context/OrgContext';
import { OrgUser } from '../../types/org';

export const OrgUsersPanel: React.FC = () => {
  const { state, addUser, updateUser, deleteUser } = useOrg();

  const [filterGroupId, setFilterGroupId] = useState<string>('ALL');
  const [includeSubGroups, setIncludeSubGroups] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<OrgUser | null>(null);

  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [salesRepCode, setSalesRepCode] = useState('');
  const [groupId, setGroupId] = useState(state.groups[0]?.id ?? '');
  const [roleId, setRoleId] = useState(state.roles[0]?.id ?? '');
  const [gradeLevel, setGradeLevel] = useState(
    state.lookups.gradeLevels.find((x) => x.active)?.label ?? ''
  );
  const [isSupervisor, setIsSupervisor] = useState(false);
  const [active, setActive] = useState(true);

  const activeGrades = useMemo(
    () => state.lookups.gradeLevels.filter((g) => g.active),
    [state.lookups.gradeLevels]
  );

  const filteredUsers = useMemo(() => {
    let allowedGroupIds: Set<string> | null = null;
    if (filterGroupId !== 'ALL') {
      allowedGroupIds = new Set([filterGroupId]);
      if (includeSubGroups) {
        for (const id of getDescendantGroupIds(filterGroupId, state.groups)) {
          allowedGroupIds.add(id);
        }
      }
    }
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return state.users.filter((u) => {
      if (allowedGroupIds && !allowedGroupIds.has(u.groupId)) return false;
      if (!q) return true;
      return (
        u.name.toLocaleLowerCase('tr-TR').includes(q) ||
        u.title.toLocaleLowerCase('tr-TR').includes(q) ||
        u.email.toLocaleLowerCase('tr-TR').includes(q) ||
        (u.salesRepCode ?? '').toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [state.users, state.groups, filterGroupId, includeSubGroups, search]);

  const openCreate = () => {
    setEditingUser(null);
    setName('');
    setTitle('');
    setEmail('');
    setPhone('');
    setSalesRepCode('');
    setGroupId(filterGroupId !== 'ALL' ? filterGroupId : state.groups[0]?.id ?? '');
    setRoleId(state.roles[0]?.id ?? '');
    setGradeLevel(activeGrades[0]?.label ?? '');
    setIsSupervisor(false);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (u: OrgUser) => {
    setEditingUser(u);
    setName(u.name);
    setTitle(u.title);
    setEmail(u.email);
    setPhone(u.phone ?? '');
    setSalesRepCode(u.salesRepCode ?? '');
    setGroupId(u.groupId);
    setRoleId(u.roleId);
    setGradeLevel(u.gradeLevel);
    setIsSupervisor(u.isSupervisor);
    setActive(u.active);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    if (editingUser) {
      updateUser({
        ...editingUser,
        name: name.trim(),
        title: title.trim() || 'Uzman',
        email: email.trim(),
        phone: phone.trim() || undefined,
        salesRepCode: salesRepCode.trim() || undefined,
        groupId,
        roleId,
        gradeLevel,
        isSupervisor,
        active,
      });
    } else {
      addUser({
        name: name.trim(),
        title: title.trim() || 'Uzman',
        email: email.trim(),
        phone: phone.trim() || undefined,
        salesRepCode: salesRepCode.trim() || undefined,
        groupId,
        roleId,
        gradeLevel,
        isSupervisor,
        active,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Kullanıcılar & Grup Atamaları</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Kullanıcıları organizasyon gruplarına, alt gruplara ve rollere atayın.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0056A4] text-white hover:bg-[#004482]"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Yeni Kullanıcı Ekle
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ad, unvan, e-posta veya plasiyer kodu ara..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0056A4] focus:bg-white"
          />
        </div>
        <select
          value={filterGroupId}
          onChange={(e) => setFilterGroupId(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">Tüm Organizasyon & Alt Gruplar</option>
          {state.groups.map((g) => (
            <option key={g.id} value={g.id}>
              [{g.code}] {g.name}
            </option>
          ))}
        </select>
        {filterGroupId !== 'ALL' && (
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSubGroups}
              onChange={(e) => setIncludeSubGroups(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Alt grupları dahil et</span>
          </label>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Kullanıcı</th>
              <th className="py-3 px-4">Organizasyon / Alt Grup</th>
              <th className="py-3 px-4">Rol</th>
              <th className="py-3 px-4">Kademe</th>
              <th className="py-3 px-4">Durum</th>
              <th className="py-3 px-4 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredUsers.map((u) => {
              const grp = state.groups.find((g) => g.id === u.groupId);
              const role = state.roles.find((r) => r.id === u.roleId);
              return (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-full bg-[#0B1F3A] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {u.avatarInitials}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <span>{u.name}</span>
                          {u.isSupervisor && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                              Yönetici
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {u.title} • {u.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                      <span className="font-mono font-bold text-slate-500">{grp?.code}</span>
                      <span>{grp?.name ?? '—'}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{role?.name ?? '—'}</td>
                  <td className="py-3 px-4 text-slate-600">{u.gradeLevel}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        u.active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {u.active ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => openEdit(u)}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#0056A4]"
                        title="Düzenle"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteUser(u.id)}
                        disabled={state.users.length <= 1}
                        className="p-1.5 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        title="Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {editingUser ? 'Kullanıcıyı Düzenle' : 'Yeni Kullanıcı Oluştur'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Ad Soyad *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Unvan
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    E-posta *
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Telefon / Plasiyer Kodu
                  </label>
                  <input
                    value={salesRepCode}
                    onChange={(e) => setSalesRepCode(e.target.value)}
                    placeholder="Örn: CP.0120"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Organizasyon / Alt Grup
                  </label>
                  <select
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {state.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        [{g.code}] {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Rol
                  </label>
                  <select
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {state.roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Kademe <span className="text-slate-400 font-normal">(Dinamik)</span>
                </label>
                <select
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {activeGrades.map((opt) => (
                    <option key={opt.id} value={opt.label}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSupervisor}
                    onChange={(e) => setIsSupervisor(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Grup Yöneticisi (Supervisor)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Aktif Kullanıcı</span>
                </label>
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0056A4] text-white hover:bg-[#004482]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingUser ? 'Güncelle' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
