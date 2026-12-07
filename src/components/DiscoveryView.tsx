import { useState } from 'react';
import {
  Search,
  Plus,
  Globe,
  ExternalLink,
  Check,
  Sparkles,
  Building2,
} from 'lucide-react';
import type { SystemState } from '../types/mersad';
import { api, sanitizeExternalUrl } from '../lib/api';

interface DiscoveryViewProps {
  state: SystemState;
  onStateChange: (next: SystemState) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

interface Candidate {
  name: string;
  category: string;
  city: string;
  country: string;
  website: string;
  socialUrl: string;
  phone: string;
  email: string;
  digitalGapNote: string;
  estimatedScore: number;
  sourceUrls: string[];
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-[#131319] border border-zinc-200 dark:border-white/[0.08] text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600';

function safeHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return rawUrl;
  }
}

export function DiscoveryView({ state, onStateChange, onNotify }: DiscoveryViewProps) {
  const [industry, setIndustry] = useState('عيادات أسنان');
  const [location, setLocation] = useState('القاهرة');
  const [count, setCount] = useState(6);
  const [campaignId, setCampaignId] = useState<string>(state.campaigns[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [groundingUrls, setGroundingUrls] = useState<string[]>([]);
  const [addedNames, setAddedNames] = useState<Set<string>>(new Set());

  const [manualName, setManualName] = useState('');
  const [manualCategory, setManualCategory] = useState('');
  const [manualCity, setManualCity] = useState('');
  const [manualWebsite, setManualWebsite] = useState('');
  const [manualSocial, setManualSocial] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const effectiveCampaignId = state.campaigns.some((c) => c.id === campaignId) ? campaignId : '';

  async function handleDiscover(e: React.FormEvent) {
    e.preventDefault();
    if (!industry.trim() || !location.trim()) return;
    setLoading(true);
    try {
      const res = await api.discover({
        industry: industry.trim(),
        location: location.trim(),
        count,
        campaignId: effectiveCampaignId || undefined,
        autoSave: false,
      });
      setCandidates(res.candidates);
      setGroundingUrls(res.groundingUrls || []);
      onNotify(res.searchSummary);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر البحث الآن', true);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddCandidate(c: Candidate) {
    try {
      const res = await api.createLead({
        name: c.name,
        category: c.category,
        city: c.city,
        country: c.country,
        website: c.website,
        socialUrl: c.socialUrl,
        phone: c.phone,
        email: c.email,
        score: c.estimatedScore,
        notes: c.digitalGapNote,
        source: 'gemini_search',
        sourceUrls: c.sourceUrls,
        campaignId: effectiveCampaignId || undefined,
      });
      onStateChange(res.state);
      setAddedNames((prev) => new Set(prev).add(c.name));
      onNotify(`تم حفظ "${c.name}" في إدارة العملاء.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر حفظ العميل', true);
    }
  }

  async function handleAddAll() {
    let added = 0;
    let latestState = state;
    for (const c of candidates) {
      if (addedNames.has(c.name)) continue;
      try {
        const res = await api.createLead({
          name: c.name,
          category: c.category,
          city: c.city,
          country: c.country,
          website: c.website,
          socialUrl: c.socialUrl,
          phone: c.phone,
          email: c.email,
          score: c.estimatedScore,
          notes: c.digitalGapNote,
          source: 'gemini_search',
          sourceUrls: c.sourceUrls,
          campaignId: effectiveCampaignId || undefined,
        });
        latestState = res.state;
        added++;
        setAddedNames((prev) => new Set(prev).add(c.name));
      } catch {
        // continue adding remaining items
      }
    }
    onStateChange(latestState);
    onNotify(`تمت إضافة ${added} عملاء جدد إلى نظام إدارة العملاء.`);
  }

  async function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    if (!manualName.trim()) return;
    setSavingManual(true);
    try {
      const res = await api.createLead({
        name: manualName.trim(),
        category: manualCategory.trim() || 'نشاط تجاري',
        city: manualCity.trim() || 'غير محدد',
        website: manualWebsite.trim(),
        socialUrl: manualSocial.trim(),
        phone: manualPhone.trim(),
        source: 'manual',
        campaignId: effectiveCampaignId || undefined,
      });
      onStateChange(res.state);
      setManualName('');
      setManualCategory('');
      setManualCity('');
      setManualWebsite('');
      setManualSocial('');
      setManualPhone('');
      onNotify('تمت إضافة النشاط بنجاح، يمكنك الآن تحليله أو فحص موقعه.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر الإضافة', true);
    } finally {
      setSavingManual(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-5">
        <div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            اكتشاف العملاء المحتملين عبر البحث العام
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            يبحث النظام عبر مصادر الويب المتاحة عن شركات ومتاجر وعيادات حقيقية، ثم يحدد مدى حاجتها لإنشاء أو تطوير موقع إلكتروني.
          </p>
        </div>

        <form onSubmit={handleDiscover} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-4">
            <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
              المجال أو نوع النشاط
            </label>
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="مثال: مطاعم، عيادات أسنان، مكاتب عقارات"
              className={inputCls}
            />
          </div>

          <div className="xl:col-span-3">
            <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
              المدينة أو المنطقة
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="مثال: القاهرة، الرياض، دبي"
              className={inputCls}
            />
          </div>

          <div className="xl:col-span-2">
            <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
              حجم الدفعة
            </label>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className={inputCls}
            >
              <option value={4}>4 نتائج</option>
              <option value={6}>6 نتائج</option>
              <option value={10}>10 نتائج</option>
            </select>
          </div>

          <div className="xl:col-span-3">
            <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
              ربط بحملة (اختياري)
            </label>
            <select
              value={effectiveCampaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className={inputCls}
            >
              <option value="">بدون حملة محددة</option>
              {state.campaigns.map((cmp) => (
                <option key={cmp.id} value={cmp.id}>
                  {cmp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 xl:col-span-12 flex justify-end pt-1">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? 'جاري البحث والاستخراج من الويب...' : 'تشغيل محرك الاكتشاف'}</span>
            </button>
          </div>
        </form>
      </section>

      {candidates.length > 0 && (
        <section className="rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                الأنشطة المكتشفة ({candidates.length})
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                أضف الفرص المناسبة إلى نظام إدارة العملاء للتحليل وكتابة رسائل التواصل
              </p>
            </div>
            <button
              onClick={handleAddAll}
              className="px-4 py-2 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة جميع النتائج للـ CRM</span>
            </button>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
            {candidates.map((c, idx) => {
              const isAdded = addedNames.has(c.name);
              const safeWeb = sanitizeExternalUrl(c.website);
              const safeSoc = sanitizeExternalUrl(c.socialUrl);

              return (
                <div key={`${c.name}-${idx}`} className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{c.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.city}</span>
                      {c.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="font-mono-num">{c.phone}</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-zinc-950 dark:text-white">
                      {c.name}
                    </h4>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {c.digitalGapNote}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                      {safeWeb ? (
                        <a
                          href={safeWeb}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-red-600 dark:text-red-500 hover:underline flex items-center gap-1"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>{safeWeb}</span>
                        </a>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          لا يوجد موقع إلكتروني مكتشف
                        </span>
                      )}
                      {safeSoc && (
                        <a
                          href={safeSoc}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-zinc-700 dark:text-zinc-300 hover:underline flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>صفحة تواصل اجتماعي</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-left">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">تقييم مبدئي</div>
                      <div className="text-xl font-extrabold font-mono-num text-red-600 dark:text-red-500">
                        {c.estimatedScore}/100
                      </div>
                    </div>

                    <button
                      onClick={() => handleAddCandidate(c)}
                      disabled={isAdded}
                      className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isAdded
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-red-600 hover:bg-red-500 text-white'
                      }`}
                    >
                      {isAdded ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      <span>{isAdded ? 'تمت الإضافة' : 'إضافة للـ CRM'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {groundingUrls.length > 0 && (
            <div className="px-6 py-3 bg-zinc-50 dark:bg-white/[0.02] border-t border-zinc-200/80 dark:border-white/[0.07] text-xs text-zinc-500 dark:text-zinc-400">
              <span>مصادر البحث: </span>
              {groundingUrls.slice(0, 5).map((u, i) => {
                const safeHref = sanitizeExternalUrl(u);
                return (
                  <span key={`${u}-${i}`}>
                    {i > 0 && ' · '}
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline text-red-600 dark:text-red-500"
                      >
                        {safeHostname(safeHref)}
                      </a>
                    ) : (
                      <span>{u}</span>
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-red-600 dark:text-red-500" />
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            إضافة نشاط يدويًا (من فيسبوك أو خرائط جوجل)
          </h3>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          إذا وجدت مطعمًا أو عيادة أو شركة بنفسك وتريد من مرصاد تحليلها وكتابة رسالة لها، أضف بياناتها هنا مباشرة.
        </p>

        <form onSubmit={handleAddManual} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="اسم النشاط التجاري *"
            className={inputCls}
          />
          <input
            type="text"
            value={manualCategory}
            onChange={(e) => setManualCategory(e.target.value)}
            placeholder="المجال (مثال: عيادة جلدية)"
            className={inputCls}
          />
          <input
            type="text"
            value={manualCity}
            onChange={(e) => setManualCity(e.target.value)}
            placeholder="المدينة"
            className={inputCls}
          />
          <input
            type="text"
            dir="ltr"
            value={manualWebsite}
            onChange={(e) => setManualWebsite(e.target.value)}
            placeholder="https://example.com"
            className={inputCls}
          />
          <input
            type="text"
            dir="ltr"
            value={manualSocial}
            onChange={(e) => setManualSocial(e.target.value)}
            placeholder="https://facebook.com/page"
            className={inputCls}
          />
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={manualPhone}
              onChange={(e) => setManualPhone(e.target.value)}
              placeholder="+20 10..."
              className={inputCls}
            />
            <button
              type="submit"
              disabled={savingManual}
              className="px-4 py-2.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{savingManual ? 'حفظ...' : 'إضافة'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
