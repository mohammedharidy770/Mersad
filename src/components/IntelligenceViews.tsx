import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Send,
  Sparkles,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Sun,
  Moon,
  Save,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import type { LeadStage, MersadSettings, OutreachTone, SystemState } from '../types/mersad';
import { STAGE_LABELS, api, formatShortDate } from '../lib/api';

interface IntelligenceProps {
  state: SystemState;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

interface SettingsViewProps extends IntelligenceProps {
  onRequestResetAll: () => void;
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600';

export function AnalyticsView({ state }: { state: SystemState }) {
  const totalLeads = state.leads.length;
  const total = Math.max(1, totalLeads);
  const stages: LeadStage[] = [
    'discovered',
    'researched',
    'outreach_ready',
    'contacted',
    'replied',
    'qualified',
    'won',
  ];

  const avgScore =
    totalLeads > 0
      ? Math.round(state.leads.reduce((s, l) => s + l.score, 0) / totalLeads)
      : 0;
  const noWebsiteCount = state.leads.filter((l) => !l.website).length;
  const conversionRate =
    totalLeads > 0
      ? Math.round(
          (state.leads.filter((l) => l.stage === 'qualified' || l.stage === 'won').length /
            totalLeads) *
            100
        )
      : 0;

  // Quality breakdown for SVG Donut Chart
  const highCount = state.leads.filter((l) => l.score >= 80).length;
  const medCount = state.leads.filter((l) => l.score >= 50 && l.score < 80).length;
  const lowCount = state.leads.filter((l) => l.score < 50).length;

  const r = 42;
  const circ = 2 * Math.PI * r;
  const highLen = totalLeads > 0 ? (highCount / totalLeads) * circ : 0;
  const medLen = totalLeads > 0 ? (medCount / totalLeads) * circ : 0;
  const lowLen = totalLeads > 0 ? (lowCount / totalLeads) * circ : 0;

  return (
    <div className="space-y-6">
      {/* Unified Hairline KPI Strip */}
      <section className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07]">
          <div className="p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              متوسط جودة الفرص
            </div>
            <div className="text-3xl font-black font-mono-num text-red-600 dark:text-red-500 mt-2">
              {avgScore}/100
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              نسبة التأهيل والتحويل
            </div>
            <div className="text-3xl font-black font-mono-num text-zinc-950 dark:text-white mt-2">
              {conversionRate}%
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              أنشطة بدون موقع إلكتروني
            </div>
            <div className="text-3xl font-black font-mono-num text-amber-600 dark:text-amber-400 mt-2">
              {noWebsiteCount}
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              رسائل التواصل المرسلة
            </div>
            <div className="text-3xl font-black font-mono-num text-zinc-950 dark:text-white mt-2">
              {state.outreach.filter((o) => o.status === 'sent').length}
            </div>
          </div>
        </div>
      </section>

      {/* Split Charts: Stage Distribution + SVG Quality Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-5">
          <div>
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              توزيع العملاء عبر مراحل القمع
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              قراءة مباشرة لعدد العملاء ونسبتهم في كل مرحلة من الاكتشاف إلى التعاقد
            </p>
          </div>

          <div className="space-y-3.5">
            {stages.map((st, idx) => {
              const count = state.leads.filter((l) => l.stage === st).length;
              const pct = totalLeads > 0 ? Math.round((count / total) * 100) : 0;
              const isCrimson = idx >= 4;
              const ratio = count === 0 ? 0.02 : Math.max(0.06, count / total);
              return (
                <div key={st} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-4 sm:col-span-3 font-medium text-zinc-700 dark:text-zinc-300 truncate">
                    {STAGE_LABELS[st]}
                  </div>
                  <div className="col-span-6 sm:col-span-7 h-2 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: ratio }}
                      transition={{ duration: 0.45, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'right' }}
                      className={`h-full w-full rounded-full ${
                        count === 0
                          ? 'bg-zinc-200 dark:bg-white/[0.08]'
                          : isCrimson
                            ? 'bg-red-600'
                            : 'bg-zinc-900 dark:bg-white'
                      }`}
                    />
                  </div>
                  <div className="col-span-2 text-left font-mono-num text-zinc-600 dark:text-zinc-400">
                    {count} ({pct}%)
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-5 p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] flex flex-col justify-between space-y-5">
          <div>
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              توزيع جودة الفرص المكتشفة
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              تصنيف العملاء حسب درجة الاحتياج للتحول الرقمي
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 110 110" className="w-32 h-32 -rotate-90" aria-hidden="true">
                <circle
                  cx="55"
                  cy="55"
                  r={r}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-zinc-100 dark:text-white/[0.06]"
                />
                {totalLeads > 0 && (
                  <>
                    <motion.circle
                      cx="55"
                      cy="55"
                      r={r}
                      fill="none"
                      stroke="#DC2626"
                      strokeWidth="12"
                      strokeDasharray={`${highLen} ${circ}`}
                      initial={{ strokeDashoffset: circ }}
                      animate={{ strokeDashoffset: 0 }}
                      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    />
                    <motion.circle
                      cx="55"
                      cy="55"
                      r={r}
                      fill="none"
                      stroke="#D97706"
                      strokeWidth="12"
                      strokeDasharray={`${medLen} ${circ}`}
                      strokeDashoffset={-highLen}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, delay: 0.2 }}
                    />
                    <motion.circle
                      cx="55"
                      cy="55"
                      r={r}
                      fill="none"
                      stroke="#71717A"
                      strokeWidth="12"
                      strokeDasharray={`${lowLen} ${circ}`}
                      strokeDashoffset={-(highLen + medLen)}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, delay: 0.3 }}
                    />
                  </>
                )}
              </svg>
              <div className="absolute text-center">
                <div className="text-2xl font-black font-mono-num text-zinc-950 dark:text-white">
                  {totalLeads}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">عميل</div>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-red-600 shrink-0" />
                  <span>فرص قوية (80–100)</span>
                </span>
                <span className="font-mono-num font-bold text-zinc-950 dark:text-white">
                  {highCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 shrink-0" />
                  <span>فرص متوسطة (50–79)</span>
                </span>
                <span className="font-mono-num font-bold text-zinc-950 dark:text-white">
                  {medCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-zinc-500 shrink-0" />
                  <span>أولوية منخفضة (&lt;50)</span>
                </span>
                <span className="font-mono-num font-bold text-zinc-950 dark:text-white">
                  {lowCount}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            أداء الحملات حسب النتائج
          </h3>
        </div>
        {state.campaigns.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            لا توجد حملات نشطة حاليًا. أنشئ حملة من قسم "حملات البحث" لبدء تتبع النتائج.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.07] text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-white/[0.02]">
                  <th className="py-3 px-4 font-medium">الحملة</th>
                  <th className="py-3 px-4 font-medium">المجال والمدينة</th>
                  <th className="py-3 px-4 font-medium text-left">مكتشف</th>
                  <th className="py-3 px-4 font-medium text-left">مؤهل</th>
                  <th className="py-3 px-4 font-medium text-left">صفقات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] text-sm">
                {state.campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-bold text-zinc-950 dark:text-white">
                      {c.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400">
                      {c.industry} · {c.location}
                    </td>
                    <td className="py-3.5 px-4 text-left font-mono-num">{c.discoveredCount}</td>
                    <td className="py-3.5 px-4 text-left font-mono-num text-red-600 dark:text-red-500 font-bold">
                      {c.qualifiedCount}
                    </td>
                    <td className="py-3.5 px-4 text-left font-mono-num font-bold">{c.wonCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function MersadAiView({ state, onStateChange, onNotify }: IntelligenceProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const quickPrompts = [
    'كم عدد العملاء المكتشفين وما هي أفضل الفرص الآن؟',
    'ما هي الحملة الأفضل أداءً حتى الآن؟',
    'اعرض ملخص حالة المشروع والاختبارات الحالية',
    'اقترح لي الخطوة التالية بناءً على البيانات الفعلية',
  ];

  async function sendPrompt(text: string) {
    if (!text.trim() || sending) return;
    setSending(true);
    setInput('');
    try {
      const res = await api.askAssistant(text.trim());
      onStateChange(res.state);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر الاتصال بالمساعد', true);
    } finally {
      setSending(false);
    }
  }

  async function handleClear() {
    try {
      const res = await api.clearAssistant();
      onStateChange(res.state);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر المسح', true);
    }
  }

  return (
    <div className="h-[calc(100vh-11rem)] min-h-[480px] flex flex-col rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-red-600 dark:text-red-500 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              MERSAD AI — المساعد المتصل ببيانات النظام
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              يقرأ بيانات العملاء والحملات والموافقات وحالة المشروع ليقترح لك قرارات مبنية على أرقامك الفعلية
            </p>
          </div>
        </div>

        <button
          onClick={handleClear}
          className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-white/[0.05] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>محادثة جديدة</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {state.chatHistory.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}
          >
            <div
              className={`max-w-2xl px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-red-600 text-white'
                  : 'bg-zinc-100 dark:bg-[#14141A] border border-zinc-200/80 dark:border-white/[0.07] text-zinc-900 dark:text-zinc-100'
              }`}
            >
              <div>{msg.content}</div>
              <div
                className={`text-[10px] mt-1.5 font-mono-num ${
                  msg.role === 'user' ? 'text-red-100' : 'text-zinc-400'
                }`}
              >
                {formatShortDate(msg.timestamp)}
              </div>
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-end">
            <div className="px-4 py-3 rounded-xl bg-zinc-100 dark:bg-[#14141A] border border-zinc-200/80 dark:border-white/[0.07] text-xs text-zinc-500 dark:text-zinc-400">
              جاري تحليل بيانات مرصاد وصياغة الإجابة...
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50 dark:bg-[#0A0A0E] space-y-3">
        <div className="flex flex-wrap gap-2">
          {quickPrompts.map((q) => (
            <button
              key={q}
              onClick={() => sendPrompt(q)}
              disabled={sending}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-700 dark:text-zinc-200 hover:border-red-600 transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اسأل مرصاد AI عن أي عميل أو حملة أو خطوة قادمة..."
            className={`flex-1 ${inputCls}`}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>إرسال</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function ControlCenterView({ state, onStateChange, onNotify }: IntelligenceProps) {
  const [running, setRunning] = useState(false);

  async function handleRunTests() {
    setRunning(true);
    try {
      const res = await api.runSystemTests();
      onStateChange(res.state);
      onNotify('تم تنفيذ فحوصات النظام الفعلية وتحديث النتائج.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تشغيل الاختبارات', true);
    } finally {
      setRunning(false);
    }
  }

  async function handleToggleMilestone(id: string, currentStatus: 'completed' | 'in_progress' | 'planned') {
    const nextStatus =
      currentStatus === 'completed'
        ? 'in_progress'
        : currentStatus === 'in_progress'
          ? 'completed'
          : 'in_progress';
    const nextProgress = nextStatus === 'completed' ? 100 : 60;
    try {
      const res = await api.updateMilestone(id, { status: nextStatus, progress: nextProgress });
      onStateChange(res.state);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تحديث المرحلة', true);
    }
  }

  return (
    <div className="space-y-6">
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
              مركز متابعة المشروع والاختبارات (Project Control Center)
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              فحص فعلي لصحة الخادم، توفر مفتاح Gemini، حارس الروابط، وتخزين البيانات المستمر
            </p>
          </div>
          <button
            onClick={handleRunTests}
            disabled={running}
            className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{running ? 'جاري الفحص...' : 'تشغيل اختبارات النظام الآن'}</span>
          </button>
        </div>

        <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] border-t border-zinc-200/80 dark:border-white/[0.07]">
          {state.tests.map((test) => (
            <div key={test.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                {test.status === 'passed' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : test.status === 'failed' ? (
                  <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
                )}
                <div>
                  <div className="text-sm font-medium text-zinc-950 dark:text-white">
                    {test.name}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    <span dir="ltr" className="font-mono-num">{test.endpoint}</span>
                    {test.message && ` · ${test.message}`}
                  </div>
                </div>
              </div>

              <div className="text-xs font-mono-num text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                {test.status === 'passed'
                  ? `ناجح · ${test.latencyMs ?? 0}ms`
                  : test.status === 'failed'
                    ? 'فشل'
                    : 'لم يُختبر بعد'}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            مراحل تطوير المنصة (اضغط لتحديث الحالة)
          </h3>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x xl:divide-x-reverse divide-zinc-200/70 dark:divide-white/[0.07]">
          {state.milestones.map((m) => (
            <button
              key={m.id}
              onClick={() => handleToggleMilestone(m.id, m.status)}
              className="p-5 text-right hover:bg-zinc-50 dark:hover:bg-white/[0.025] transition-colors space-y-2 border-b border-zinc-200/70 dark:border-white/[0.06] cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-500 dark:text-zinc-400">{m.phase}</span>
                <span
                  className={
                    m.status === 'completed'
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : m.status === 'in_progress'
                        ? 'text-red-600 dark:text-red-500 font-semibold'
                        : 'text-zinc-400'
                  }
                >
                  {m.status === 'completed'
                    ? 'مكتمل 100%'
                    : m.status === 'in_progress'
                      ? `قيد التنفيذ · ${m.progress}%`
                      : 'مخطط له'}
                </span>
              </div>
              <div className="text-sm font-bold text-zinc-950 dark:text-white">{m.title}</div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{m.description}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SettingsView({
  state,
  onStateChange,
  onNotify,
  onRequestResetAll,
}: SettingsViewProps) {
  const [form, setForm] = useState<MersadSettings>(state.settings);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  useEffect(() => {
    setForm(state.settings);
  }, [state.settings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateSettings(form);
      onStateChange(res.state);
      onNotify('تم حفظ الإعدادات وتطبيق المظهر بنجاح.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات', true);
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      onNotify('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.', true);
      return;
    }
    setChangingPass(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      onNotify('تم تحديث كلمة مرور الدخول بنجاح.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور', true);
    } finally {
      setChangingPass(false);
    }
  }

  async function handleClearExamples() {
    try {
      const res = await api.clearExampleLeads();
      onStateChange(res.state);
      onNotify('تم مسح الأمثلة التوضيحية بنجاح.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر مسح الأمثلة', true);
    }
  }

  const hasExamples = state.leads.some((l) => l.isExample);

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={handleSave}>
        <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-5">
          <div>
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
              هوية المرسل وتخصيص الرسائل
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              تُستخدم هذه البيانات تلقائيًا عند صياغة رسائل التواصل للعملاء — بدون الحاجة لربط أي حساب خارجي.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                اسم الوكالة أو العلامة التجارية
              </label>
              <input
                type="text"
                value={form.agencyName}
                onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                اسمك الذي يظهر في الرسائل
              </label>
              <input
                type="text"
                value={form.senderName}
                onChange={(e) => setForm({ ...form, senderName: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                المسمى الوظيفي
              </label>
              <input
                type="text"
                value={form.senderRole}
                onChange={(e) => setForm({ ...form, senderRole: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                رابط معرض الأعمال (Portfolio)
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.portfolioUrl}
                onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
                className={`font-mono-num ${inputCls}`}
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                نبرة رسائل التواصل الافتراضية
              </label>
              <select
                value={form.defaultTone}
                onChange={(e) => setForm({ ...form, defaultTone: e.target.value as OutreachTone })}
                className={inputCls}
              >
                <option value="professional">احترافي استشاري</option>
                <option value="friendly">ودي عملي</option>
                <option value="direct">مباشر ومختصر</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                مظهر المنصة
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, theme: 'dark' })}
                  className={`flex-1 py-2.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    form.theme === 'dark'
                      ? 'border-red-600 bg-red-600/10 text-red-600 dark:text-red-500'
                      : 'border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>الوضع الداكن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, theme: 'light' })}
                  className={`flex-1 py-2.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    form.theme === 'light'
                      ? 'border-red-600 bg-red-600/10 text-red-600 dark:text-red-500'
                      : 'border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>الوضع الفاتح</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-200/80 dark:border-white/[0.07] space-y-2">
            <label className="block text-xs text-zinc-500 dark:text-zinc-400">
              رابط Webhook خارجي للإرسال التلقائي (اختياري — لربط WhatsApp Business API أو Make / Zapier مستقبلاً)
            </label>
            <input
              type="url"
              dir="ltr"
              value={form.webhookOutreachUrl || ''}
              onChange={(e) => setForm({ ...form, webhookOutreachUrl: e.target.value })}
              placeholder="https://hook.example.com/mersad-outreach"
              className={`font-mono-num ${inputCls}`}
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>
        </section>
      </form>

      {/* Owner Password Change */}
      <form onSubmit={handleChangePassword}>
        <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-red-600 dark:text-red-500" />
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              تغيير كلمة مرور حساب المالك
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="password"
              dir="ltr"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="كلمة المرور الحالية"
              className={`font-mono-num ${inputCls}`}
            />
            <input
              type="password"
              dir="ltr"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="كلمة المرور الجديدة (8 أحرف فأكثر)"
              className={`font-mono-num ${inputCls}`}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingPass}
              className="px-5 py-2 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
            >
              {changingPass ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
            </button>
          </div>
        </section>
      </form>

      {/* Data Reset / Zeroing Control */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-red-600/25 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              إدارة وتصفير بيانات المنصة
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
              تقدر تمسح الأمثلة التوضيحية فقط، أو تصفر جميع البيانات (العملاء، الحملات، الرسائل، والمتابعات) للبدء من الصفر تمامًا دون المساس بحساب دخولك.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-zinc-200/80 dark:border-white/[0.07]">
          {hasExamples && (
            <button
              type="button"
              onClick={handleClearExamples}
              className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05] cursor-pointer"
            >
              مسح الأمثلة التوضيحية فقط
            </button>
          )}
          <button
            type="button"
            onClick={onRequestResetAll}
            className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>تصفير جميع البيانات (البدء من الصفر)</span>
          </button>
        </div>
      </section>
    </div>
  );
}
