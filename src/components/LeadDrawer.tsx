import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Globe,
  Phone,
  Mail,
  Sparkles,
  Gauge,
  Send,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import type { Lead, LeadStage, OutreachChannel, SystemState } from '../types/mersad';
import {
  STAGE_LABELS,
  STAGE_COLORS,
  sanitizeExternalUrl,
  formatShortDate,
  api,
} from '../lib/api';

interface LeadDrawerProps {
  lead: Lead | null;
  onClose: () => void;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  onNavigateToApprovals: () => void;
}

export function LeadDrawer({
  lead,
  onClose,
  onStateChange,
  onNotify,
  onNavigateToApprovals,
}: LeadDrawerProps) {
  const [busyAction, setBusyAction] = useState<'research' | 'audit' | 'outreach' | 'stage' | null>(null);
  const [channel, setChannel] = useState<OutreachChannel>('whatsapp');

  const safeWebsite = lead ? sanitizeExternalUrl(lead.website) : null;
  const safeSocial = lead ? sanitizeExternalUrl(lead.socialUrl) : null;

  async function handleRunResearch() {
    if (!lead) return;
    setBusyAction('research');
    try {
      const res = await api.researchLead({ leadId: lead.id });
      if (res.state) onStateChange(res.state);
      onNotify(`تم إكمال التحليل الذكي وتحديث تقييم ${lead.name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر التحليل', true);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRunAudit() {
    if (!lead || !safeWebsite) return;
    setBusyAction('audit');
    try {
      const res = await api.auditWebsite({ url: safeWebsite, leadId: lead.id });
      if (res.state) onStateChange(res.state);
      onNotify(`تم فحص الموقع ${safeWebsite} بنجاح.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر فحص الموقع', true);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDraftOutreach() {
    if (!lead) return;
    setBusyAction('outreach');
    try {
      const res = await api.generateOutreach({ leadId: lead.id, channel });
      onStateChange(res.state);
      onNotify('تم إنشاء مسودة الرسالة وإرسالها لمركز الموافقة.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر إنشاء الرسالة', true);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleStageChange(stage: LeadStage) {
    if (!lead) return;
    setBusyAction('stage');
    try {
      const res = await api.updateLead(lead.id, { stage });
      onStateChange(res.state);
      onNotify(`تم نقل العميل إلى مرحلة: ${STAGE_LABELS[stage]}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تحديث المرحلة', true);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    if (!lead) return;
    try {
      const res = await api.deleteLead(lead.id);
      onStateChange(res.state);
      onNotify('تم حذف السجل من قاعدة البيانات.');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر الحذف', true);
    }
  }

  return (
    <AnimatePresence>
      {lead && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-full bg-white dark:bg-[#0B0B0F] border-r border-zinc-200 dark:border-white/[0.08] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="px-6 py-5 border-b border-zinc-200/80 dark:border-white/[0.07] flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{lead.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lead.city}</span>
                  {lead.isExample && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-600 dark:text-amber-400 font-medium">مثال توضيحي</span>
                    </>
                  )}
                </div>
                <h2 className="text-xl font-bold text-zinc-950 dark:text-white mt-1 truncate">
                  {lead.name}
                </h2>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-left">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">تقييم الفرصة</div>
                  <div className="text-xl font-extrabold font-mono-num text-red-600 dark:text-red-500">
                    {lead.score}/100
                  </div>
                </div>
                <button
                  onClick={onClose}
                  aria-label="إغلاق التفاصيل"
                  className="p-2 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6 border-b border-zinc-200/80 dark:border-white/[0.07]">
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                    <Globe className="w-4 h-4 text-zinc-400 shrink-0" />
                    {safeWebsite ? (
                      <a
                        href={safeWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-red-600 dark:text-red-500 hover:underline flex items-center gap-1 truncate"
                      >
                        <span className="truncate">{safeWebsite}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">لا يوجد موقع إلكتروني معروف</span>
                    )}
                  </div>

                  {safeSocial && (
                    <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                      <ExternalLink className="w-4 h-4 text-zinc-400 shrink-0" />
                      <a href={safeSocial} target="_blank" rel="noopener noreferrer" className="hover:underline truncate">
                        {safeSocial}
                      </a>
                    </div>
                  )}

                  {lead.phone && (
                    <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300 font-mono-num">
                      <Phone className="w-4 h-4 text-zinc-400 shrink-0" />
                      <span dir="ltr">{lead.phone}</span>
                    </div>
                  )}

                  {lead.email && (
                    <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                      <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
                      <span className="truncate">{lead.email}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs text-zinc-500 dark:text-zinc-400">
                    مرحلة العميل في قمع المبيعات
                  </label>
                  <select
                    value={lead.stage}
                    disabled={busyAction === 'stage'}
                    onChange={(e) => handleStageChange(e.target.value as LeadStage)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    {(Object.keys(STAGE_LABELS) as LeadStage[]).map((st) => (
                      <option key={st} value={st}>
                        {STAGE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
                    <span>الحالة الحالية:</span>
                    <span className={STAGE_COLORS[lead.stage]}>{STAGE_LABELS[lead.stage]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{formatShortDate(lead.updatedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={handleRunResearch}
                    disabled={busyAction !== null}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{busyAction === 'research' ? 'جاري التحليل...' : 'تحليل الذكاء الاصطناعي'}</span>
                  </button>

                  {safeWebsite && (
                    <button
                      onClick={handleRunAudit}
                      disabled={busyAction !== null}
                      className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-white/[0.1] hover:bg-zinc-100 dark:hover:bg-white/[0.05] disabled:opacity-50 text-sm font-medium text-zinc-900 dark:text-white flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Gauge className="w-4 h-4" />
                      <span>{busyAction === 'audit' ? 'جاري الفحص...' : 'فحص أداء الموقع'}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as OutreachChannel)}
                    className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-900 dark:text-white"
                  >
                    <option value="whatsapp">واتساب</option>
                    <option value="email">إيميل</option>
                    <option value="social">رسالة سوشيال</option>
                  </select>
                  <button
                    onClick={handleDraftOutreach}
                    disabled={busyAction !== null}
                    className="px-4 py-2 rounded-lg bg-zinc-950 dark:bg-white hover:opacity-90 disabled:opacity-50 text-white dark:text-zinc-950 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-opacity cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{busyAction === 'outreach' ? 'جاري الكتابة...' : 'إنشاء رسالة تواصل'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-zinc-200/80 dark:border-white/[0.07]">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  نتائج التحليل والفرصة التجارية
                </h3>
                {lead.research ? (
                  <div className="space-y-5 text-sm">
                    <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {lead.research.summary}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07] pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
                      <div className="pb-4 md:pb-0 md:pl-5 space-y-2.5">
                        <div className="text-xs font-bold text-red-600 dark:text-red-500">
                          الفجوات والمشكلات المكتشفة
                        </div>
                        <ul className="space-y-2 text-zinc-700 dark:text-zinc-300">
                          {lead.research.digitalGaps.map((gap, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                              <span>{gap}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-4 md:pt-0 md:pr-5 space-y-2.5">
                        <div className="text-xs font-bold text-zinc-900 dark:text-white">
                          اقتراح التطوير والحل المناسب
                        </div>
                        <p className="font-bold text-zinc-950 dark:text-white">
                          {lead.research.proposedOffer}
                        </p>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                          القيمة التقديرية للمشروع: ${lead.research.estimatedValueUsd}
                        </div>
                        <ul className="space-y-2 text-zinc-700 dark:text-zinc-300 pt-1">
                          {lead.research.recommendations.map((rec, i) => (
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
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {lead.notes || 'لم يتم تشغيل تحليل الذكاء الاصطناعي التفصيلي لهذا العميل بعد.'}
                  </p>
                )}
              </div>

              {lead.audit && (
                <div className="space-y-4 pt-4 border-t border-zinc-200/80 dark:border-white/[0.07]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                      تقرير فحص الموقع التقني
                    </h3>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                      {lead.audit.source === 'pagespeed' ? 'PageSpeed Insights' : 'فحص الخادم المباشر'} ·{' '}
                      {lead.audit.responseTimeMs ?? 0}ms
                    </span>
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-x-reverse divide-zinc-200/80 dark:divide-white/[0.07] rounded-xl border border-zinc-200/80 dark:border-white/[0.08] overflow-hidden">
                    <div className="p-3.5">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">الأداء</div>
                      <div className="text-lg font-extrabold font-mono-num text-red-600 dark:text-red-500 mt-0.5">
                        {lead.audit.performanceScore}/100
                      </div>
                    </div>
                    <div className="p-3.5">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">SEO</div>
                      <div className="text-lg font-extrabold font-mono-num text-zinc-950 dark:text-white mt-0.5">
                        {lead.audit.seoScore}/100
                      </div>
                    </div>
                    <div className="p-3.5">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">الأمان والموبايل</div>
                      <div className="text-xs font-semibold text-zinc-950 dark:text-white mt-1.5">
                        {lead.audit.https ? 'HTTPS' : 'بدون HTTPS'} · {lead.audit.mobileFriendly ? 'متجاوب' : 'غير متجاوب'}
                      </div>
                    </div>
                  </div>

                  {lead.audit.uxCritique && (
                    <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {lead.audit.uxCritique}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-4 border-t border-zinc-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4 bg-zinc-50 dark:bg-[#09090C]">
              <button
                onClick={handleDelete}
                className="px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-500 hover:bg-red-500/10 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف السجل</span>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onNavigateToApprovals();
                }}
                className="text-xs font-semibold text-red-600 dark:text-red-500 hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <span>الانتقال إلى مركز المراجعة والموافقة</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
