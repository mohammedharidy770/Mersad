import { useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Play, Pause, Trash2, Target } from 'lucide-react';
import type { Campaign, SystemState } from '../types/mersad';
import { api, formatShortDate } from '../lib/api';

interface CampaignsViewProps {
  state: SystemState;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const inputCls =
  'px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600';

export function CampaignsView({ state, onStateChange, onNotify }: CampaignsViewProps) {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [location, setLocation] = useState('');
  const [targetCount, setTargetCount] = useState(50);
  const [creating, setCreating] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !industry.trim() || !location.trim()) return;
    setCreating(true);
    try {
      const res = await api.createCampaign({
        name: name.trim(),
        industry: industry.trim(),
        location: location.trim(),
        targetCount,
      });
      onStateChange(res.state);
      setName('');
      setIndustry('');
      setLocation('');
      onNotify('تم إنشاء الحملة بنجاح.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر إنشاء الحملة', true);
    } finally {
      setCreating(false);
    }
  }

  async function handleRunBatch(cmp: Campaign) {
    setRunningId(cmp.id);
    try {
      const res = await api.discover({
        industry: cmp.industry,
        location: cmp.location,
        count: 6,
        campaignId: cmp.id,
        autoSave: true,
      });
      if (res.state) onStateChange(res.state);
      onNotify(`اكتملت دفعة الحملة: تمت إضافة ${res.addedCount ?? 0} عملاء جدد.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تشغيل الحملة', true);
    } finally {
      setRunningId(null);
    }
  }

  async function handleToggleStatus(cmp: Campaign) {
    const nextStatus = cmp.status === 'active' ? 'paused' : 'active';
    try {
      const res = await api.updateCampaign(cmp.id, { status: nextStatus });
      onStateChange(res.state);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر التحديث', true);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await api.deleteCampaign(id);
      onStateChange(res.state);
      onNotify('تم حذف الحملة.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
    }
  }

  return (
    <div className="space-y-6">
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
        <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
          إنشاء حملة بحث واكتشاف جديدة
        </h2>

        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسم الحملة (مثال: مطاعم شرق الرياض)"
            className={`xl:col-span-4 ${inputCls}`}
          />
          <input
            type="text"
            required
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder="المجال (مثال: مطاعم)"
            className={`xl:col-span-3 ${inputCls}`}
          />
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="المدينة"
            className={`xl:col-span-2 ${inputCls}`}
          />
          <input
            type="number"
            min={5}
            max={1000}
            value={targetCount}
            onChange={(e) => setTargetCount(Number(e.target.value))}
            placeholder="الهدف"
            className={`xl:col-span-1 font-mono-num ${inputCls}`}
          />
          <button
            type="submit"
            disabled={creating}
            className="sm:col-span-2 xl:col-span-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? 'جاري الإنشاء...' : 'إضافة الحملة'}</span>
          </button>
        </form>
      </section>

      {state.campaigns.length === 0 ? (
        <section className="p-12 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] text-center space-y-2">
          <Target className="w-6 h-6 text-red-500 mx-auto" />
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            لا توجد حملات بحث حاليًا (0 حملات).
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            أنشئ أول حملة بالأعلى لتحديد المجال والمدينة والبدء بسحب العملاء تلقائيًا.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {state.campaigns.map((cmp) => {
            const pct = Math.min(100, Math.round((cmp.discoveredCount / Math.max(1, cmp.targetCount)) * 100));
            const ratio = cmp.discoveredCount > 0 ? Math.max(0.05, pct / 100) : 0;
            const isRunning = runningId === cmp.id;
            return (
              <div
                key={cmp.id}
                className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {cmp.industry} · {cmp.location} ·{' '}
                      <span className={cmp.status === 'active' ? 'text-red-600 dark:text-red-500 font-semibold' : 'text-amber-500'}>
                        {cmp.status === 'active' ? 'نشطة' : 'متوقفة مؤقتًا'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white mt-1">
                      {cmp.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleToggleStatus(cmp)}
                      title={cmp.status === 'active' ? 'إيقاف مؤقت' : 'استئناف'}
                      className="p-2 rounded-lg border border-zinc-200 dark:border-white/[0.09] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      {cmp.status === 'active' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => handleDelete(cmp.id)}
                      title="حذف الحملة"
                      className="p-2 rounded-lg border border-zinc-200 dark:border-white/[0.09] text-red-600 dark:text-red-500 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                    <span>التقدم: {cmp.discoveredCount} / {cmp.targetCount}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: ratio }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'right' }}
                      className="w-full h-full bg-red-600 rounded-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07] pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] text-xs">
                  <div className="pl-3">
                    <div className="text-zinc-500 dark:text-zinc-400">مكتشف</div>
                    <div className="text-base font-bold font-mono-num mt-0.5">{cmp.discoveredCount}</div>
                  </div>
                  <div className="px-3">
                    <div className="text-zinc-500 dark:text-zinc-400">مؤهل</div>
                    <div className="text-base font-bold font-mono-num text-red-600 dark:text-red-500 mt-0.5">
                      {cmp.qualifiedCount}
                    </div>
                  </div>
                  <div className="pr-3">
                    <div className="text-zinc-500 dark:text-zinc-400">صفقات ناجحة</div>
                    <div className="text-base font-bold font-mono-num mt-0.5">{cmp.wonCount}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-zinc-400 font-mono-num">
                    آخر تشغيل: {formatShortDate(cmp.lastRunAt)}
                  </span>
                  <button
                    onClick={() => handleRunBatch(cmp)}
                    disabled={isRunning || cmp.status !== 'active'}
                    className="px-4 py-2 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 disabled:opacity-50 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isRunning ? 'جاري السحب...' : 'جلب دفعة عملاء الآن'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
