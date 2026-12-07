import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  ArrowUpLeft,
  Sparkles,
  CheckSquare,
  CalendarClock,
  TrendingUp,
  RotateCcw,
} from 'lucide-react';
import type { Lead, NavSection, SystemState } from '../types/mersad';
import { STAGE_LABELS, STAGE_COLORS, api } from '../lib/api';

interface DashboardViewProps {
  state: SystemState;
  onNavigate: (section: NavSection) => void;
  onSelectLead: (lead: Lead) => void;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  onRequestResetAll: () => void;
}

const cardEase = [0.16, 1, 0.3, 1] as const;

function ScoreRing({ score }: { score: number }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;
  return (
    <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
      <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.75"
          className="text-zinc-200 dark:text-white/[0.08]"
        />
        <motion.circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.65, ease: cardEase }}
          className="text-red-600 dark:text-red-500"
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold font-mono-num text-zinc-950 dark:text-white">
        {clamped}
      </span>
    </div>
  );
}

export function DashboardView({
  state,
  onNavigate,
  onSelectLead,
  onStateChange,
  onNotify,
  onRequestResetAll,
}: DashboardViewProps) {
  const [industry, setIndustry] = useState('مطاعم');
  const [location, setLocation] = useState('القاهرة');
  const [discovering, setDiscovering] = useState(false);

  const totalLeads = state.leads.length;
  const realLeads = state.leads.filter((l) => !l.isExample).length;
  const highOpportunities = state.leads.filter((l) => l.score >= 80 && l.stage !== 'archived').length;
  const pendingApprovals = state.outreach.filter((o) => o.status === 'pending_approval').length;
  const qualifiedOrWon = state.leads.filter((l) => l.stage === 'qualified' || l.stage === 'won').length;
  const hasAnyData =
    totalLeads > 0 || state.campaigns.length > 0 || state.outreach.length > 0 || state.followUps.length > 0;

  const funnelSteps = [
    { label: 'مكتشف', count: state.leads.length },
    {
      label: 'محلّل',
      count: state.leads.filter((l) => l.stage !== 'discovered' && l.stage !== 'archived').length,
    },
    {
      label: 'تم التواصل',
      count: state.leads.filter((l) =>
        ['contacted', 'replied', 'qualified', 'won'].includes(l.stage)
      ).length,
    },
    {
      label: 'تفاعل وردّ',
      count: state.leads.filter((l) => ['replied', 'qualified', 'won'].includes(l.stage)).length,
    },
    {
      label: 'مؤهل',
      count: state.leads.filter((l) => ['qualified', 'won'].includes(l.stage)).length,
    },
    { label: 'عميل فعلي', count: state.leads.filter((l) => l.stage === 'won').length },
  ];

  const topLeads = [...state.leads]
    .filter((l) => l.stage !== 'archived')
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  async function handleQuickDiscover(e: React.FormEvent) {
    e.preventDefault();
    if (!industry.trim() || !location.trim()) return;
    setDiscovering(true);
    try {
      const res = await api.discover({
        industry: industry.trim(),
        location: location.trim(),
        count: 6,
        autoSave: true,
      });
      if (res.state) onStateChange(res.state);
      onNotify(`تم اكتشاف وإضافة ${res.addedCount ?? res.candidates.length} عملاء جدد إلى إدارة العملاء.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر الاكتشاف الآن', true);
    } finally {
      setDiscovering(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Executive Command Hero */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: cardEase }}
        className="relative overflow-hidden p-6 sm:p-8 rounded-xl bg-[#0B0B0F] bg-arch-grid border border-zinc-800/90 dark:border-white/[0.09] text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-20 w-72 h-72 rounded-full bg-red-600/15 blur-3xl"
        />
        <div className="relative space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold text-red-500">
                من البحث إلى العميل · محرك الصيد والتحويل
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-snug">
                اكتشف الأنشطة التجارية وحوّلها إلى عملاء فعليين
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                حدّد المجال والمدينة، وسيبحث مرصاد في المصادر العامة، يقيّم احتياج كل نشاط لموقع إلكتروني، ويجهز رسائل التواصل لمراجعتك.
              </p>
            </div>

            {hasAnyData && (
              <button
                type="button"
                onClick={onRequestResetAll}
                className="self-start lg:self-end px-3.5 py-2 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-red-600/15 hover:border-red-500/40 text-xs font-semibold text-zinc-300 hover:text-red-400 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير البيانات (البدء من الصفر)</span>
              </button>
            )}
          </div>

          {/* Unified Command Search Bar */}
          <form
            onSubmit={handleQuickDiscover}
            className="p-1.5 rounded-xl bg-[#131319] border border-white/[0.1] flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5"
          >
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="المجال المستهدف (مثال: مطاعم، عيادات أسنان)"
              className="flex-1 px-4 py-2.5 rounded-lg bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:bg-white/[0.03]"
            />
            <div className="hidden sm:block w-px h-6 bg-white/[0.08]" aria-hidden="true" />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="المدينة أو المنطقة (القاهرة)"
              className="sm:w-56 px-4 py-2.5 rounded-lg bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:bg-white/[0.03]"
            />
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={discovering}
              className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>{discovering ? 'جاري البحث...' : 'ابدأ الاكتشاف'}</span>
            </motion.button>
          </form>
        </div>
      </motion.section>

      {/* Unified Architectural 4-Metric Hairline Strip */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.06, ease: cardEase }}
        className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07]">
          <div className="p-5 flex flex-col justify-between">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              إجمالي العملاء في النظام
            </div>
            <div className="text-3xl font-extrabold font-mono-num text-zinc-950 dark:text-white mt-2">
              {totalLeads}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 font-mono-num">
              {realLeads} فعلي · {totalLeads - realLeads} توضيحي
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              فرص مرتفعة (+80)
            </div>
            <div className="text-3xl font-extrabold font-mono-num text-red-600 dark:text-red-500 mt-2">
              {highOpportunities}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
              أولوية تواصل فوري
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              رسائل بانتظار موافقتك
            </div>
            <div className="text-3xl font-extrabold font-mono-num text-zinc-950 dark:text-white mt-2">
              {pendingApprovals}
            </div>
            <button
              onClick={() => onNavigate('approvals')}
              className="text-xs font-semibold text-red-600 dark:text-red-500 hover:underline mt-2 text-right cursor-pointer"
            >
              مراجعة مركز الموافقة
            </button>
          </div>

          <div className="p-5 flex flex-col justify-between">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              عملاء مؤهلون وصفقات
            </div>
            <div className="text-3xl font-extrabold font-mono-num text-zinc-950 dark:text-white mt-2">
              {qualifiedOrWon}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
              نهاية قمع التأهيل
            </div>
          </div>
        </div>
      </motion.section>

      {/* Stepped Sales Funnel Pipeline (Flat Single-Elevation Surface) */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1, ease: cardEase }}
        className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              مسار التصفية والتحويل (Sales Funnel)
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              تدرّج العملاء من مرحلة الاكتشاف حتى العميل الفعلي الجاهز للتنفيذ
            </p>
          </div>
          <button
            onClick={() => onNavigate('followups')}
            className="text-xs font-semibold text-red-600 dark:text-red-500 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>إدارة المتابعات والردود</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-x-4 gap-y-5 pt-2 border-t border-zinc-200/80 dark:border-white/[0.07]">
          {funnelSteps.map((step, idx) => {
            const maxCount = Math.max(1, funnelSteps[0].count);
            const ratio = step.count === 0 ? 0.04 : Math.max(0.14, step.count / maxCount);
            const isFinal = idx >= 4;
            return (
              <div key={step.label} className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-medium truncate">{step.label}</span>
                  <span className="font-mono-num text-[11px] shrink-0">0{idx + 1}</span>
                </div>
                <div className="text-2xl font-extrabold font-mono-num text-zinc-950 dark:text-white">
                  {step.count}
                </div>
                <div className="w-full h-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: ratio }}
                    transition={{ duration: 0.55, delay: 0.04 * idx, ease: cardEase }}
                    style={{ transformOrigin: 'right' }}
                    className={`w-full h-full rounded-full ${
                      isFinal ? 'bg-red-600' : 'bg-zinc-900 dark:bg-white'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* Top Opportunities & Quick Shortcuts */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              أعلى الفرص المتاحة حسب التقييم
            </h3>
            <button
              onClick={() => onNavigate('leads')}
              className="text-xs font-semibold text-red-600 dark:text-red-500 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              عرض كل العملاء ({totalLeads})
            </button>
          </div>

          {topLeads.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                قاعدة العملاء فارغة حاليًا (0 عملاء).
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                استخدم شريط الاكتشاف بالأعلى لجلب أول دفعة عملاء حقيقيين، أو افتح مركز الاكتشاف لإضافة نشاط يدويًا.
              </p>
              <button
                onClick={() => onNavigate('discovery')}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
              >
                الانتقال لمركز الاكتشاف
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              {topLeads.map((lead, idx) => (
                <motion.button
                  key={lead.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: 0.03 * idx, ease: cardEase }}
                  onClick={() => onSelectLead(lead)}
                  className="w-full px-6 py-3.5 text-right hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-zinc-950 dark:text-white truncate">
                      {lead.name}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                      <span>{lead.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lead.city}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lead.website ? 'يمتلك موقعًا' : 'بدون موقع إلكتروني'}</span>
                      {lead.isExample && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400">مثال توضيحي</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className={`hidden sm:inline text-xs font-medium ${STAGE_COLORS[lead.stage]}`}>
                      {STAGE_LABELS[lead.stage]}
                    </span>
                    <ScoreRing score={lead.score} />
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-4">
          <div className="p-5 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-2">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white pb-1">
              الخطوات السريعة اليوم
            </h3>

            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] text-sm">
              <button
                onClick={() => onNavigate('approvals')}
                className="w-full py-3.5 flex items-center justify-between text-right hover:text-red-600 dark:hover:text-red-500 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <CheckSquare className="w-4 h-4 text-red-600 dark:text-red-500 shrink-0" />
                  <span>مراجعة الرسائل المعلقة</span>
                </span>
                <span className="font-mono-num font-bold">{pendingApprovals}</span>
              </button>

              <button
                onClick={() => onNavigate('followups')}
                className="w-full py-3.5 flex items-center justify-between text-right hover:text-red-600 dark:hover:text-red-500 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <CalendarClock className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                  <span>تحليل ردود العملاء</span>
                </span>
                <span className="font-mono-num font-bold">
                  {state.followUps.filter((f) => f.status !== 'completed').length}
                </span>
              </button>

              <button
                onClick={() => onNavigate('research')}
                className="w-full py-3.5 flex items-center justify-between text-right hover:text-red-600 dark:hover:text-red-500 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-red-600 dark:text-red-500 shrink-0" />
                  <span>تحليل وتقييم عميل جديد</span>
                </span>
                <ArrowUpLeft className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>

              <button
                onClick={() => onNavigate('analytics')}
                className="w-full py-3.5 flex items-center justify-between text-right hover:text-red-600 dark:hover:text-red-500 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <TrendingUp className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                  <span>تقرير أداء الحملات</span>
                </span>
                <span className="font-mono-num font-bold">{state.campaigns.length}</span>
              </button>

              {hasAnyData && (
                <button
                  onClick={onRequestResetAll}
                  className="w-full pt-3.5 pb-1 flex items-center justify-between text-right text-red-600 dark:text-red-500 hover:underline transition-colors cursor-pointer text-xs font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>تصفير بيانات المنصة والبدء من الصفر</span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
