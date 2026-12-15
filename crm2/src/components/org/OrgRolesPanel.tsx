import React, { useState } from 'react';
import { Lock, Plus, Shield } from 'lucide-react';
import { useOrg } from '../../context/OrgContext';
import { FIELD_LABELS, MODULE_META } from '../../data/seedOrgData';
import { FieldAccess, FieldKey } from '../../types/org';

const ALL_FIELDS = Object.keys(FIELD_LABELS) as FieldKey[];

export const OrgRolesPanel: React.FC = () => {
  const { state, addRole, updateRoleModulePerm, updateRoleFieldPerm } = useOrg();
  const [selectedRoleId, setSelectedRoleId] = useState(state.roles[0]?.id ?? '');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleGroup, setNewRoleGroup] = useState(state.groups[0]?.id ?? '');

  const selectedRole = state.roles.find((r) => r.id === selectedRoleId) ?? state.roles[0];

  const handleAddRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    const created = addRole(newRoleName, newRoleGroup, 'Özel rol');
    setSelectedRoleId(created.id);
    setNewRoleName('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-slate-900">Roller & Yetki Matrisi</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Her rol için modül yetkilerini (Görüntüle / Oluştur / Düzenle / Onayla) ve hassas alan erişimlerini yönetin.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Roles List */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="space-y-1.5">
            {state.roles.map((r) => {
              const isSelected = r.id === selectedRole?.id;
              const grp = state.groups.find((g) => g.id === r.groupId);
              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedRoleId(r.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{r.name}</span>
                  </div>
                  <div
                    className={`text-[11px] mt-1 truncate ${
                      isSelected ? 'text-blue-200' : 'text-slate-500'
                    }`}
                  >
                    {grp ? `[${grp.code}] ${grp.name}` : r.description}
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAddRole} className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-[11px] font-semibold text-slate-600">Yeni Rol Ekle</div>
            <input
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="Örn: Bölge Satış Temsilcisi"
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
            <select
              value={newRoleGroup}
              onChange={(e) => setNewRoleGroup(e.target.value)}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {state.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.code}] {g.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0056A4] text-white hover:bg-[#004482]"
            >
              <Plus className="w-3.5 h-3.5" />
              Rol Oluştur
            </button>
          </form>
        </div>

        {/* Permission Matrices */}
        {selectedRole && (
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 overflow-x-auto">
              <div className="text-xs font-bold text-slate-900 mb-3">
                Modül Yetkileri — {selectedRole.name}
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Modül</th>
                    <th className="py-2 px-3 text-center">Görüntüle</th>
                    <th className="py-2 px-3 text-center">Oluştur</th>
                    <th className="py-2 px-3 text-center">Düzenle</th>
                    <th className="py-2 px-3 text-center">Onayla</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MODULE_META.map((mod) => {
                    const p = selectedRole.modulePermissions[mod.key];
                    return (
                      <tr key={mod.key} className="hover:bg-slate-50/70">
                        <td className="py-2 pr-3 font-medium text-slate-800">{mod.label}</td>
                        {(['view', 'create', 'edit', 'approve'] as const).map((k) => (
                          <td key={k} className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={p?.[k] ?? false}
                              onChange={(e) =>
                                updateRoleModulePerm(selectedRole.id, mod.key, k, e.target.checked)
                              }
                              className="rounded border-slate-300 text-[#0056A4] cursor-pointer"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 mb-3">
                <Lock className="w-3.5 h-3.5 text-[#0056A4]" />
                <span>Alan Bazlı Erişim Kuralları</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ALL_FIELDS.map((fk) => {
                  const access = selectedRole.fieldPermissions[fk];
                  return (
                    <div
                      key={fk}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <span className="font-medium text-slate-700">{FIELD_LABELS[fk]}</span>
                      <select
                        value={access}
                        onChange={(e) =>
                          updateRoleFieldPerm(selectedRole.id, fk, e.target.value as FieldAccess)
                        }
                        className="px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded bg-white"
                      >
                        <option value="hidden">Gizli</option>
                        <option value="read">Salt Okunur</option>
                        <option value="edit">Düzenlenebilir</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
