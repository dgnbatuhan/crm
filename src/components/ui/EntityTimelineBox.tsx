import React, { useState } from 'react';
import {
  CheckSquare,
  MessageSquare,
  PhoneCall,
  Send,
  Square,
  Zap,
} from 'lucide-react';
import { useCRM } from '../../context/CRMContext';
import { TimelineEntry } from '../../types/crm';

interface EntityTimelineBoxProps {
  entityId: string;
  title?: string;
  readOnly?: boolean;
}

export const EntityTimelineBox: React.FC<EntityTimelineBoxProps> = ({
  entityId,
  title = 'Aktivite, Not & Görev Geçmişi (Timeline)',
  readOnly = false,
}) => {
  const { state, activeUser, canViewDept, addTimelineEntry, toggleTimelineTask } = useCRM();
  const [kind, setKind] = useState<'comment' | 'task' | 'call'>('comment');
  const [content, setContent] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignedToUserId, setAssignedToUserId] = useState(activeUser.id);

  const entries = state.timeline.filter((t) => t.entityId === entityId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    addTimelineEntry({
      entityId,
      type: kind,
      content: content.trim(),
      dueDate: kind === 'task' ? dueDate || undefined : undefined,
      assignedToUserId: kind === 'task' ? assignedToUserId : undefined,
      completed: kind === 'task' ? false : undefined,
    });
    setContent('');
    setDueDate('');
  };

  const renderIcon = (t: TimelineEntry['type']) => {
    if (t === 'task') return <CheckSquare className="w-3.5 h-3.5 text-amber-600" />;
    if (t === 'call') return <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />;
    if (t === 'system') return <Zap className="w-3.5 h-3.5 text-[#0056A4]" />;
    return <MessageSquare className="w-3.5 h-3.5 text-slate-500" />;
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-bold uppercase tracking-wide text-[#0B1F3A] flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-[#0056A4]" />
          {title} ({entries.length})
        </div>
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'comment', label: 'Yorum' },
              { id: 'call', label: 'Arama' },
              { id: 'task', label: 'Görev' },
            ] as const
          ).map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKind(k.id)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                kind === k.id
                  ? 'bg-[#0056A4] text-white border-[#0056A4]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {!readOnly && <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            kind === 'task'
              ? 'Takip görevi yazın...'
              : kind === 'call'
                ? 'Telefon görüşme özeti girin...'
                : 'Ekip içi not veya yorum ekleyin...'
          }
          className="flex-1 min-w-[200px] border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
        />
        {kind === 'task' && (
          <>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="border border-slate-300 rounded-md px-2 py-1.5 text-xs bg-white"
            />
            <select
              value={assignedToUserId}
              onChange={(e) => setAssignedToUserId(e.target.value)}
              className="max-w-48 border border-slate-300 rounded-md px-2 py-1.5 text-xs bg-white"
            >
              {state.users.filter((user) => canViewDept(user.departmentId)).map((user) => (
                <option key={user.id} value={user.id}>{user.name}</option>
              ))}
            </select>
          </>
        )}
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#143057]"
        >
          <Send className="w-3 h-3" />
          Ekle
        </button>
      </form>}

      {entries.length === 0 ? (
        <div className="text-[11px] text-slate-400 text-center py-2">
          Henüz aktivite kaydı yok. Yukarıdan yorum, telefon görüşmesi veya görev ekleyebilirsiniz.
        </div>
      ) : (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="bg-white border border-slate-200 rounded-md px-3 py-2 flex items-start gap-2.5 text-xs"
            >
              <div className="w-6 h-6 rounded-full bg-[#0B1F3A] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {entry.authorInitials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                    {renderIcon(entry.type)}
                    {entry.authorName}
                  </span>
                  <span className="text-[10px] text-slate-400 tabular-nums">{entry.createdAt}</span>
                </div>
                <div className="mt-1 flex items-start gap-1.5">
                  {entry.type === 'task' && (
                    <button
                      type="button"
                      onClick={() => !readOnly && toggleTimelineTask(entry.id)}
                      disabled={readOnly}
                      className="mt-0.5 text-slate-500 hover:text-emerald-600"
                    >
                      {entry.completed ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Square className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <span
                    className={`text-slate-700 ${
                      entry.completed ? 'line-through text-slate-400' : ''
                    }`}
                  >
                    {entry.content}
                    {entry.assignedToUserId && (
                      <span className="ml-1.5 text-[10px] text-slate-500">
                        Atanan: {state.users.find((user) => user.id === entry.assignedToUserId)?.name ?? 'Kullanıcı bulunamadı'}
                      </span>
                    )}
                    {entry.dueDate && (
                      <span className="ml-1.5 text-[10px] font-mono text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                        Termin: {entry.dueDate}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
