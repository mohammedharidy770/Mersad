import { useState } from 'react';
import {
  Sparkles,
  Gauge,
  CheckCircle2,
  AlertTriangle,
  Globe,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { Lead, SystemState, WebsiteAuditResult } from '../types/mersad';
import { api } from '../lib/api';

interface ResearchViewProps {
  state: SystemState;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const inputCls =
  'px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600';

export function AiResearchView({ state, onStateChange, onNotify }: ResearchViewProps) {
  const [selectedLeadId, setSelectedLeadId] = useState<string>(state.leads[0]?.id || '');
  const [loading, setLoading] = useState(false);

  const effectiveLeadId = state.leads.some((l) => l.id === selectedLeadId)
    ? selectedLeadId
    : state.leads[0]?.id || '';
  const selectedLead: Lead | undefined = state.leads.find((l) => l.id === effectiveLeadId);

  async function handleAnalyze() {
    if (!effectiveLeadId) return;
    setLoading(true);
    try {
      const res = await api.researchLead({ leadId: effectiveLeadId });
      if (res.state) onStateChange(res.state);
      onNotify('تم إكمال التحليل الذكي وتحديث درجة الفرصة.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر التحليل', true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            التحليل والبحث الذكي للعملاء (AI Research & Lead Scoring)
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            يفحص النظام بيانات النشاط التجاري ويحدد فجواته الرقمية ويقترح العرض الأنسب وقيمته التقديرية.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={effectiveLeadId}
            onChange={(e) => setSelectedLeadId(e.target.value)}
            className={`flex-1 ${inputCls}`}
          >
            <option value="">اختر عميلاً لتحليله...</option>
            {state.leads.map((lead) => (
              <option key={lead.id} value={lead.id}>
                {lead.name} ({lead.category} — {lead.score}/100)
              </option>
            ))}
          </select>

          <button
            onClick={handleAnalyze}
            disabled={!effectiveLeadId || loading}
            className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'جاري التحليل...' : 'تشغيل التحليل الذكي'}</span>
          </button>
        </div>
      </section>

      {selectedLead ? (
        <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-200/80 dark:border-white/[0.07]">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {selectedLead.category} · {selectedLead.city}
                {selectedLead.isExample && ' · مثال توضيحي'}
              </div>
              <h3 className="text-xl font-bold text-zinc-950 dark:text-white mt-1">
                {selectedLead.name}
              </h3>
            </div>
            <div className="text-left">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">درجة الفرصة</div>
              <div className="text-3xl font-extrabold font-mono-num text-red-600 dark:text-red-500">
                {selectedLead.score}/100
              </div>
            </div>
          </div>

          {selectedLead.research ? (
            <div className="space-y-6">
              <div>
                <h4 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2">
                  ملخص التشخيص الرقمي
                </h4>
                <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                  {selectedLead.research.summary}
                </p>
              </div>

              {/* Clean Hairline Split — No Nested Boxes */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07] pt-4 border-t border-zinc-200/80 dark:border-white/[0.07]">
                <div className="pb-5 md:pb-0 md:pl-6 space-y-3">
                  <h4 className="text-sm font-bold text-red-600 dark:text-red-500">
                    نتائج التحليل والفجوات المكتشفة
                  </h4>
                  <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                    {selectedLead.research.digitalGaps.map((gap, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        <span>{gap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 md:pt-0 md:pr-6 space-y-3">
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                    اقتراح التطوير والحل المناسب
                  </h4>
                  <div className="text-base font-bold text-zinc-950 dark:text-white">
                    {selectedLead.research.proposedOffer}
                  </div>
                  <div className="text-xs font-mono-num text-zinc-500 dark:text-zinc-400">
                    القيمة التقديرية للمشروع: ${selectedLead.research.estimatedValueUsd}
                  </div>
                  <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300 pt-1">
                    {selectedLead.research.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              لم يتم تحليل هذا العميل بعد. اضغط "تشغيل التحليل الذكي" بالأعلى لاستخراج الفجوات الرقمية واقتراح العرض.
            </div>
          )}
        </section>
      ) : (
        <section className="p-10 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] text-center text-sm text-zinc-500 dark:text-zinc-400">
          لا يوجد عملاء حاليًا في النظام. أضف عميلاً من مركز الاكتشاف لتشغيل التحليل الذكي عليه.
        </section>
      )}
    </div>
  );
}

export function WebsiteAuditorView({ state, onStateChange, onNotify }: ResearchViewProps) {
  const [url, setUrl] = useState('https://example.com');
  const [leadId, setLeadId] = useState('');
  const [loading, setLoading] = useState(false);
  const [audit, setAudit] = useState<WebsiteAuditResult | null>(null);

  const effectiveLeadId = state.leads.some((l) => l.id === leadId) ? leadId : '';

  async function handleRunAudit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    try {
      const res = await api.auditWebsite({
        url: url.trim(),
        leadId: effectiveLeadId || undefined,
      });
      if (res.audit) setAudit(res.audit);
      if (res.state) onStateChange(res.state);
      onNotify('تم إكمال فحص الموقع بنجاح.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر فحص الموقع', true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            فاحص المواقع الإلكتروني (Website Auditor & PageSpeed)
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            أدخل رابط موقع أي شركة أو مطعم أو عيادة لفحص السرعة الفعلية، التوافق مع الموبايل، الأمان HTTPS، وهيكل الـ SEO.
          </p>
        </div>

        <form onSubmit={handleRunAudit} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3">
          <input
            type="text"
            dir="ltr"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://clinic-example.com"
            className={`xl:col-span-5 font-mono-num ${inputCls}`}
          />

          <select
            value={effectiveLeadId}
            onChange={(e) => {
              const id = e.target.value;
              setLeadId(id);
              const found = state.leads.find((l) => l.id === id);
              if (found?.website) setUrl(found.website);
            }}
            className={`xl:col-span-4 ${inputCls}`}
          >
            <option value="">فحص مستقل (أو اختر عميلاً لربط التقرير)</option>
            {state.leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 xl:col-span-3 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gauge className="w-4 h-4" />
            <span>{loading ? 'جاري الفحص...' : 'فحص الموقع'}</span>
          </button>
        </form>
      </section>

      {audit && (
        <section className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 text-red-600 dark:text-red-500 shrink-0" />
              <span dir="ltr" className="text-sm font-mono-num font-semibold truncate">
                {audit.url}
              </span>
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
              المصدر: {audit.source === 'pagespeed' ? 'Google PageSpeed Insights' : 'فحص الخادم المباشر'} ·{' '}
              HTTP {audit.statusCode ?? '—'} · {audit.responseTimeMs ?? 0}ms
            </div>
          </div>

          {/* Unified 4-Metric Hairline Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07] border-b border-zinc-200/80 dark:border-white/[0.07]">
            <div className="p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">درجة الأداء والسرعة</div>
              <div className="text-2xl font-extrabold font-mono-num text-red-600 dark:text-red-500 mt-1">
                {audit.performanceScore}/100
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">جاهزية SEO</div>
              <div className="text-2xl font-extrabold font-mono-num text-zinc-950 dark:text-white mt-1">
                {audit.seoScore}/100
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>اتصال مشفر HTTPS</span>
              </div>
              <div className="text-base font-bold mt-1.5 text-zinc-950 dark:text-white">
                {audit.https ? 'مفعّل وآمن' : 'غير مفعّل'}
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                <span>التوافق مع الجوال</span>
              </div>
              <div className="text-base font-bold mt-1.5 text-zinc-950 dark:text-white">
                {audit.mobileFriendly ? 'متجاوب (Viewport)' : 'غير متوافق'}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {audit.uxCritique && (
              <div className="space-y-1.5 pb-5 border-b border-zinc-200/80 dark:border-white/[0.07]">
                <div className="text-xs font-bold text-red-600 dark:text-red-500">
                  تقييم تجربة المستخدم والتحويل
                </div>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {audit.uxCritique}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07]">
              <div className="pb-5 md:pb-0 md:pl-6">
                <h4 className="text-sm font-bold text-zinc-950 dark:text-white mb-3">
                  المشكلات التقنية المكتشفة
                </h4>
                {audit.issues.length === 0 ? (
                  <p className="text-sm text-emerald-600 dark:text-emerald-400">
                    لم يتم رصد مشكلات تقنية حرجة في الفحص الأساسي.
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                    {audit.issues.map((issue, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        <span>{issue}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-5 md:pt-0 md:pr-6">
                <h4 className="text-sm font-bold text-zinc-950 dark:text-white mb-3">
                  توصيات التطوير المقترحة
                </h4>
                <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                  {audit.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
