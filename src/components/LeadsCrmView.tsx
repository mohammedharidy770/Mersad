import { useMemo, useState } from 'react';
import { Search, Trash2, Sparkles, ArrowUpDown, RotateCcw } from 'lucide-react';
import type { Lead, LeadStage, SystemState } from '../types/mersad';
import { STAGE_LABELS, STAGE_COLORS, api, formatShortDate } from '../lib/api';

interface LeadsCrmViewProps {
  state: SystemState;
  initialQuery?: string;
  onSelectLead: (lead: Lead) => void;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  onRequestResetAll?: () => void;
}

export function LeadsCrmView({
  state,
  initialQuery = '',
  onSelectLead,
  onStateChange,
  onNotify,
  onRequestResetAll,
}: LeadsCrmViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [stageFilter, setStageFilter] = useState<'all' | LeadStage>('all');
  const [sortBy, setSortBy] = useState<'score' | 'recent'>('score');
  const [clearing, setClearing] = useState(false);

  const hasExamples = state.leads.some((l) => l.isExample);
  const hasAnyData =
    state.leads.length > 0 || state.campaigns.length > 0 || state.outreach.length > 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.leads
      .filter((l) => {
        if (stageFilter !== 'all' && l.stage !== stageFilter) return false;
        if (!q) return true;
        return (
          l.name.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          l.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'score') return b.score - a.score;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [state.leads, query, stageFilter, sortBy]);

  async function handleClearExamples() {
    setClearing(true);
    try {
      const res = await api.clearExampleLeads();
      onStateChange(res.state);
      onNotify('تمت إزالة جميع الأمثلة التوضيحية لإبقاء بياناتك الحقيقية فقط.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر المسح', true);
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالاسم أو المجال أو المدينة..."
              className="w-full pr-9 pl-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <button
            onClick={() => setSortBy((prev) => (prev === 'score' ? 'recent' : 'score'))}
            className="px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/[0.09] text-xs font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>{sortBy === 'score' ? 'الترتيب: الأعلى تقييمًا' : 'الترتيب: الأحدث'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasExamples && (
            <button
              onClick={handleClearExamples}
              disabled={clearing}
              className="px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/[0.09] text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.04] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-500" />
              <span>{clearing ? 'جاري المسح...' : 'مسح الأمثلة التوضيحية'}</span>
            </button>
          )}
          {hasAnyData && onRequestResetAll && (
            <button
              onClick={onRequestResetAll}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-red-600 dark:text-red-500 hover:bg-red-500/10 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير الكل</span>
            </button>
          )}
        </div>
      </div>

      {/* Linear-style Segmented Stage Filter */}
      <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-[#0D0D11] border border-transparent dark:border-white/[0.08] rounded-xl overflow-x-auto">
        <button
          onClick={() => setStageFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            stageFilter === 'all'
              ? 'bg-white dark:bg-white/[0.1] text-zinc-950 dark:text-white font-bold shadow-xs'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium'
          }`}
        >
          الكل (<span className="font-mono-num">{state.leads.length}</span>)
        </button>
        {(Object.keys(STAGE_LABELS) as LeadStage[]).map((st) => {
          const cnt = state.leads.filter((l) => l.stage === st).length;
          return (
            <button
              key={st}
              onClick={() => setStageFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                stageFilter === st
                  ? 'bg-white dark:bg-white/[0.1] text-red-600 dark:text-red-400 font-bold shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium'
              }`}
            >
              {STAGE_LABELS[st]} (<span className="font-mono-num">{cnt}</span>)
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-red-500 mx-auto" />
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {state.leads.length === 0
                ? 'قاعدة بيانات العملاء فارغة حاليًا (0 عملاء).'
                : 'لا توجد نتائج مطابقة لهذا الفلتر.'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              جرّب تشغيل حملة اكتشاف جديدة أو إضافة نشاط يدويًا من مركز الاكتشاف.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.07] text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-white/[0.02]">
                  <th className="py-3 px-4 font-medium">النشاط التجاري</th>
                  <th className="py-3 px-4 font-medium">المجال والمدينة</th>
                  <th className="py-3 px-4 font-medium">الحضور الرقمي</th>
                  <th className="py-3 px-4 font-medium">المرحلة</th>
                  <th className="py-3 px-4 font-medium text-left">التقييم</th>
                  <th className="py-3 px-4 font-medium text-left">آخر تحديث</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] text-sm">
                {filtered.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectLead(lead)}
                    className="cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-zinc-950 dark:text-white">
                        {lead.name}
                      </div>
                      {lead.isExample && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400">
                          مثال توضيحي
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                      {lead.category} · {lead.city}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {lead.website ? (
                        <span className="text-zinc-900 dark:text-white font-medium">يمتلك موقعًا</span>
                      ) : lead.socialUrl ? (
                        <span className="text-red-600 dark:text-red-500 font-medium">سوشيال فقط</span>
                      ) : (
                        <span className="text-zinc-500 dark:text-zinc-400">غير معروف</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className={STAGE_COLORS[lead.stage]}>{STAGE_LABELS[lead.stage]}</span>
                    </td>
                    <td className="py-3.5 px-4 text-left font-mono-num font-extrabold text-red-600 dark:text-red-500">
                      {lead.score}/100
                    </td>
                    <td className="py-3.5 px-4 text-left text-xs text-zinc-500 dark:text-zinc-400 font-mono-num whitespace-nowrap">
                      {formatShortDate(lead.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
