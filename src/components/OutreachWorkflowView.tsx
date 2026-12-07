import { useState } from 'react';
import {
  Send,
  Check,
  X,
  Copy,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  MessageSquareText,
} from 'lucide-react';
import type {
  OutreachChannel,
  OutreachMessage,
  OutreachTone,
  SystemState,
} from '../types/mersad';
import {
  CHANNEL_LABELS,
  CLASSIFICATION_LABELS,
  api,
  buildMailtoHref,
  buildWhatsAppHref,
  formatShortDate,
} from '../lib/api';

interface WorkflowProps {
  state: SystemState;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const inputCls =
  'px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600';

export function OutreachView({ state, onStateChange, onNotify }: WorkflowProps) {
  const [leadId, setLeadId] = useState(state.leads[0]?.id || '');
  const [channel, setChannel] = useState<OutreachChannel>('whatsapp');
  const [tone, setTone] = useState<OutreachTone>(state.settings.defaultTone);
  const [generating, setGenerating] = useState(false);

  const effectiveLeadId = state.leads.some((l) => l.id === leadId)
    ? leadId
    : state.leads[0]?.id || '';

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveLeadId) return;
    setGenerating(true);
    try {
      const res = await api.generateOutreach({ leadId: effectiveLeadId, channel, tone });
      onStateChange(res.state);
      onNotify('تم إنشاء الرسالة المخصصة وإضافتها إلى مركز الموافقة.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر توليد الرسالة', true);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            مولّد رسائل التواصل المخصصة (Outreach)
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            يكتب النظام رسالة بيع احترافية مبنية على نشاط العميل والمشكلات الرقمية التي اكتشفها، ثم يضعها في مركز المراجعة قبل الإرسال.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3">
          <select
            value={effectiveLeadId}
            onChange={(e) => setLeadId(e.target.value)}
            className={`sm:col-span-2 xl:col-span-4 ${inputCls}`}
          >
            <option value="">اختر العميل...</option>
            {state.leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.score}/100)
              </option>
            ))}
          </select>

          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as OutreachChannel)}
            className={`xl:col-span-3 ${inputCls}`}
          >
            <option value="whatsapp">واتساب</option>
            <option value="email">بريد إلكتروني</option>
            <option value="social">سوشيال ميديا</option>
          </select>

          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as OutreachTone)}
            className={`xl:col-span-3 ${inputCls}`}
          >
            <option value="professional">أسلوب استشاري احترافي</option>
            <option value="friendly">أسلوب ودي عملي</option>
            <option value="direct">أسلوب مباشر ومختصر</option>
          </select>

          <button
            type="submit"
            disabled={!effectiveLeadId || generating}
            className="sm:col-span-2 xl:col-span-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{generating ? 'جاري الصياغة...' : 'إنشاء رسالة'}</span>
          </button>
        </form>
      </section>

      <section className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            سجل الرسائل المنشأة ({state.outreach.length})
          </h3>
        </div>
        {state.outreach.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            لم يتم إنشاء رسائل تواصل بعد. اختر عميلاً بالأعلى لتوليد أول رسالة مخصصة.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
            {state.outreach.map((msg) => (
              <div key={msg.id} className="p-6 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-sm font-bold text-zinc-950 dark:text-white">
                    {msg.leadName}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                    {CHANNEL_LABELS[msg.channel]} ·{' '}
                    {msg.status === 'pending_approval'
                      ? 'بانتظار الموافقة'
                      : msg.status === 'approved'
                        ? 'موافق عليها'
                        : msg.status === 'sent'
                          ? 'تم الإرسال'
                          : 'مرفوضة'}
                  </div>
                </div>
                {msg.subject && (
                  <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    الموضوع: {msg.subject}
                  </div>
                )}
                <p className="text-sm text-zinc-600 dark:text-zinc-300 whitespace-pre-line leading-relaxed">
                  {msg.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function ApprovalCenterView({ state, onStateChange, onNotify }: WorkflowProps) {
  const [filter, setFilter] = useState<'pending_approval' | 'approved' | 'sent' | 'all'>('pending_approval');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftBody, setDraftBody] = useState('');

  const items = state.outreach.filter((o) => (filter === 'all' ? true : o.status === filter));

  async function handleStatus(msg: OutreachMessage, status: OutreachMessage['status'], bodyOverride?: string) {
    try {
      const res = await api.updateOutreach(msg.id, {
        status,
        body: bodyOverride !== undefined ? bodyOverride : undefined,
      });
      onStateChange(res.state);
      setEditingId(null);
      if (status === 'approved') onNotify('تمت الموافقة على الرسالة، جاهزة للإرسال الآن.');
      else if (status === 'sent') onNotify('تم تسجيل الإرسال وإنشاء موعد متابعة تلقائي للعميل.');
      else if (status === 'rejected') onNotify('تم استبعاد الرسالة.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر التحديث', true);
    }
  }

  function handleCopy(text: string) {
    navigator.clipboard.writeText(text);
    onNotify('تم نسخ نص الرسالة إلى الحافظة.');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            مركز المراجعة والموافقة (Approval Center)
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            قرار الإرسال النهائي يبقى دائمًا تحت سيطرتك: راجع الرسالة، عدّلها، ثم ابعتها عبر واتساب أو الإيميل.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-[#0D0D11] border border-transparent dark:border-white/[0.08] rounded-xl overflow-x-auto max-w-full self-start">
          {(
            [
              ['pending_approval', 'بانتظار الموافقة'],
              ['approved', 'جاهزة للإرسال'],
              ['sent', 'مرسلة'],
              ['all', 'الكل'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filter === key
                  ? 'bg-white dark:bg-white/[0.1] text-red-600 dark:text-red-400 font-bold shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="p-12 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] text-center text-sm text-zinc-500 dark:text-zinc-400">
          لا توجد رسائل في هذا التبويب حاليًا.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((msg) => {
            const lead = state.leads.find((l) => l.id === msg.leadId);
            const waHref = buildWhatsAppHref(lead?.phone, msg.body);
            const mailHref = buildMailtoHref(lead?.email, msg.subject || `اقتراح تطوير رقمي — ${msg.leadName}`, msg.body);
            const isEditing = editingId === msg.id;

            return (
              <div
                key={msg.id}
                className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {CHANNEL_LABELS[msg.channel]} ·{' '}
                      <span className="font-mono-num">{formatShortDate(msg.createdAt)}</span>
                    </div>
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5">
                      {msg.leadName}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopy(msg.body)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs flex items-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-white/[0.04] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>

                    {!isEditing && (
                      <button
                        onClick={() => {
                          setEditingId(msg.id);
                          setDraftBody(msg.body);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs hover:bg-zinc-50 dark:hover:bg-white/[0.04] cursor-pointer"
                      >
                        تعديل النص
                      </button>
                    )}
                  </div>
                </div>

                {msg.subject && (
                  <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    الموضوع: {msg.subject}
                  </div>
                )}

                {isEditing ? (
                  <div className="space-y-3">
                    <textarea
                      rows={5}
                      value={draftBody}
                      onChange={(e) => setDraftBody(e.target.value)}
                      className="w-full p-3.5 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleStatus(msg, msg.status, draftBody)}
                        className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                      >
                        حفظ التعديل
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-lg bg-zinc-50 dark:bg-white/[0.025] text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-line leading-relaxed">
                    {msg.body}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
                  <div className="flex flex-wrap items-center gap-2">
                    {msg.status === 'pending_approval' && (
                      <>
                        <button
                          onClick={() => handleStatus(msg, 'approved')}
                          className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>موافقة على الرسالة</span>
                        </button>
                        <button
                          onClick={() => handleStatus(msg, 'rejected')}
                          className="px-3.5 py-2 rounded-lg text-red-600 dark:text-red-500 hover:bg-red-500/10 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>استبعاد</span>
                        </button>
                      </>
                    )}

                    {(msg.status === 'approved' || msg.status === 'pending_approval') && (
                      <button
                        onClick={() => handleStatus(msg, 'sent')}
                        className="px-4 py-2 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>تأكيد أنه تم الإرسال</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-red-600 dark:text-red-500 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <span>فتح في واتساب</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {mailHref && (
                      <a
                        href={mailHref}
                        className="text-zinc-700 dark:text-zinc-300 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <span>فتح تطبيق الإيميل</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FollowUpManagerView({ state, onStateChange, onNotify }: WorkflowProps) {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newLeadId, setNewLeadId] = useState('');

  const effectiveNewLeadId = state.leads.some((l) => l.id === newLeadId) ? newLeadId : '';

  async function handleQualify(id: string) {
    const reply = (replyDrafts[id] || '').trim();
    if (!reply) {
      onNotify('اكتب أو الصق رد العميل أولاً ليقوم النظام بتحليله.', true);
      return;
    }
    setBusyId(id);
    try {
      const res = await api.qualifyFollowUp(id, { clientReply: reply });
      onStateChange(res.state);
      onNotify('تم تحليل رد العميل وتصنيفه وتحديث مرحلته في قمع المبيعات.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر التحليل', true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkWon(id: string) {
    setBusyId(id);
    try {
      const res = await api.qualifyFollowUp(id, { markWon: true });
      onStateChange(res.state);
      onNotify('مبروك! تم تحويل العميل إلى "عميل فعلي" في قمع المبيعات.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر التحديث', true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveNewLeadId) return;
    try {
      const res = await api.createFollowUp({ leadId: effectiveNewLeadId });
      onStateChange(res.state);
      setNewLeadId('');
      onNotify('تمت جدولة متابعة جديدة.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر الجدولة', true);
    }
  }

  return (
    <div className="space-y-6">
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            إدارة المتابعات وتأهيل الردود (Follow-up Funnel)
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            عندما يرد عليك أي عميل، الصق رده هنا ليتم تصنيفه، نقل مرحلته في القمع، واقتراح الرد التالي لإغلاق الصفقة.
          </p>
        </div>

        <form onSubmit={handleCreateFollowUp} className="flex items-center gap-2 shrink-0">
          <select
            value={effectiveNewLeadId}
            onChange={(e) => setNewLeadId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-950 dark:text-white"
          >
            <option value="">إضافة عميل للمتابعة...</option>
            {state.leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!effectiveNewLeadId}
            className="px-4 py-2 rounded-lg bg-red-600 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            جدولة
          </button>
        </form>
      </section>

      {state.followUps.length === 0 ? (
        <div className="p-12 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] text-center text-sm text-zinc-500 dark:text-zinc-400">
          لا توجد متابعات حاليًا. عند تأكيد إرسال أي رسالة من مركز الموافقة سيتم إنشاء متابعة تلقائيًا.
        </div>
      ) : (
        <div className="space-y-4">
          {state.followUps.map((fu) => (
            <div
              key={fu.id}
              className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                    {CHANNEL_LABELS[fu.channel]} · موعد المتابعة: {formatShortDate(fu.dueAt)}
                  </div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5">
                    {fu.leadName}
                  </h3>
                </div>

                {fu.status !== 'completed' ? (
                  <button
                    onClick={() => handleMarkWon(fu.id)}
                    disabled={busyId === fu.id}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد إغلاق الصفقة (عميل فعلي)</span>
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    مكتملة — تم التحويل لعميل فعلي
                  </span>
                )}
              </div>

              {fu.clientReply && (
                <div className="p-4 rounded-lg bg-zinc-50 dark:bg-white/[0.025] space-y-2 text-sm">
                  <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    آخر رد مسجل من العميل:
                  </div>
                  <p className="text-zinc-800 dark:text-zinc-200">{fu.clientReply}</p>
                  {fu.aiClassification && (
                    <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.07] text-xs text-red-600 dark:text-red-500 font-bold">
                      التصنيف: {CLASSIFICATION_LABELS[fu.aiClassification]}
                    </div>
                  )}
                  {fu.aiSummary && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{fu.aiSummary}</p>
                  )}
                </div>
              )}

              {fu.suggestedNextReply && (
                <div className="p-4 rounded-lg bg-red-500/[0.06] border border-red-500/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-red-600 dark:text-red-500">
                      الرد التالي المقترح لتصفية العميل وإغلاق الاتفاق:
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(fu.suggestedNextReply || '');
                        onNotify('تم نسخ الرد المقترح.');
                      }}
                      className="text-xs text-red-600 dark:text-red-500 hover:underline flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الرد</span>
                    </button>
                  </div>
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    {fu.suggestedNextReply}
                  </p>
                </div>
              )}

              {fu.status !== 'completed' && (
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <input
                    type="text"
                    value={replyDrafts[fu.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [fu.id]: e.target.value }))
                    }
                    placeholder="الصق رد العميل هنا (مثال: تمام ابعتلي التفاصيل والأسعار)..."
                    className={`flex-1 ${inputCls}`}
                  />
                  <button
                    onClick={() => handleQualify(fu.id)}
                    disabled={busyId === fu.id}
                    className="px-4 py-2.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageSquareText className="w-4 h-4" />
                    <span>{busyId === fu.id ? 'جاري التأهيل...' : 'تحليل الرد وتوليد المتابعة'}</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
