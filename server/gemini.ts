import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  FollowUpItem,
  Lead,
  LeadResearch,
  MersadSettings,
  OpportunityLevel,
  OutreachChannel,
  OutreachTone,
  ReplyClassification,
  SystemState,
  WebsiteAuditResult,
} from '../src/types/mersad.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('مفتاح GEMINI_API_KEY غير متوفر على الخادم.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonBlock(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBracket = raw.indexOf('[');
  const firstBrace = raw.indexOf('{');
  const start =
    firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)
      ? firstBracket
      : firstBrace;
  if (start === -1) return raw.trim();
  const lastBracket = raw.lastIndexOf(']');
  const lastBrace = raw.lastIndexOf('}');
  const end = Math.max(lastBracket, lastBrace);
  if (end <= start) return raw.trim();
  return raw.slice(start, end + 1);
}

export interface DiscoveredCandidate {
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

export async function discoverBusinessesWithGemini(params: {
  industry: string;
  location: string;
  count: number;
  existingNames: string[];
}): Promise<{ candidates: DiscoveredCandidate[]; searchSummary: string; groundingUrls: string[] }> {
  const ai = getAiClient();
  const targetCount = Math.min(Math.max(params.count || 6, 3), 12);

  const prompt = `
ابحث في الويب عن ${targetCount} أنشطة تجارية حقيقية في مجال "${params.industry}" داخل "${params.location}".
تجنب تكرار هذه الأسماء الموجودة بالفعل: ${params.existingNames.slice(0, 20).join('، ') || 'لا يوجد'}.

لكل نشاط حقيقي تجده في نتائج البحث:
- اكتب الاسم التجاري الدقيق.
- اذكر المدينة والدولة.
- اذكر رابط الموقع الإلكتروني الرسمي إن وُجد (أو اتركه فارغًا "" إذا لم تجد موقعًا رسميًا).
- اذكر رابط صفحة فيسبوك أو إنستجرام إن وُجدت (أو "").
- اذكر رقم الهاتف التجاري المتاح للعامة أو البريد الإلكتروني إن وُجد (أو "").
- قيّم حاجته لإنشاء أو تطوير موقع إلكتروني من 0 إلى 100 (حيث 80-95 تعني فرصة مرتفعة جدًا مثل عدم وجود موقع أو وجود صفحة سوشيال فقط أو موقع ضعيف).
- اكتب ملاحظة موجزة بالعربية توضح الفجوة الرقمية.

أعد النتيجة بصيغة JSON فقط كمصفوفة (Array) من الكائنات بالضبط بهذه الحقول:
[
  {
    "name": "string",
    "category": "string",
    "city": "string",
    "country": "string",
    "website": "string",
    "socialUrl": "string",
    "phone": "string",
    "email": "string",
    "digitalGapNote": "string",
    "estimatedScore": 85
  }
]
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const groundingUrls: string[] = [];
  for (const ch of chunks) {
    if (ch.web?.uri) {
      groundingUrls.push(ch.web.uri);
    }
  }
  const uniqueGroundingUrls = Array.from(new Set(groundingUrls)).slice(0, 12);

  const rawText = (response.text ?? '').trim();
  let parsed: Array<Partial<DiscoveredCandidate>> = [];
  try {
    const jsonText = extractJsonBlock(rawText);
    const data = JSON.parse(jsonText);
    if (Array.isArray(data)) {
      parsed = data;
    }
  } catch {
    // Secondary structured normalization pass if search output returned prose
    const normalizeRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `استخرج الأنشطة التجارية من النص التالي وأعدها كـ JSON Array مطابق تمامًا:\n\n${rawText}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              category: { type: Type.STRING },
              city: { type: Type.STRING },
              country: { type: Type.STRING },
              website: { type: Type.STRING },
              socialUrl: { type: Type.STRING },
              phone: { type: Type.STRING },
              email: { type: Type.STRING },
              digitalGapNote: { type: Type.STRING },
              estimatedScore: { type: Type.INTEGER },
            },
          },
        },
      },
    });
    try {
      parsed = JSON.parse((normalizeRes.text ?? '[]').trim());
    } catch {
      parsed = [];
    }
  }

  const candidates: DiscoveredCandidate[] = parsed
    .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 1)
    .map((item) => ({
      name: (item.name ?? '').trim(),
      category: (item.category || params.industry).trim(),
      city: (item.city || params.location).trim(),
      country: (item.country || '').trim(),
      website: (item.website || '').trim(),
      socialUrl: (item.socialUrl || '').trim(),
      phone: (item.phone || '').trim(),
      email: (item.email || '').trim(),
      digitalGapNote: (item.digitalGapNote || 'تم اكتشاف النشاط عبر البحث العام ويحتاج تقييم الحضور الرقمي.').trim(),
      estimatedScore: Math.max(20, Math.min(99, Number(item.estimatedScore) || 75)),
      sourceUrls: uniqueGroundingUrls.slice(0, 4),
    }));

  return {
    candidates,
    searchSummary: `تم العثور على ${candidates.length} نشاطًا تجاريًا من مصادر البحث المتاحة.`,
    groundingUrls: uniqueGroundingUrls,
  };
}

export async function analyzeBusinessWithGemini(lead: {
  name: string;
  category: string;
  city: string;
  website?: string;
  socialUrl?: string;
  notes?: string;
}): Promise<{
  score: number;
  opportunityLevel: OpportunityLevel;
  research: LeadResearch;
}> {
  const ai = getAiClient();
  const prompt = `
حلل هذا النشاط التجاري من منظور وكالة أو مطور مواقع إلكترونية يبحث عن فرص تطوير حقيقية:
- الاسم: ${lead.name}
- المجال: ${lead.category}
- المدينة: ${lead.city}
- الموقع الإلكتروني الحالي: ${lead.website || 'لا يوجد موقع إلكتروني معروف'}
- رابط السوشيال ميديا: ${lead.socialUrl || 'غير متوفر'}
- ملاحظات إضافية: ${lead.notes || 'لا يوجد'}

قيّم احتمالية احتياجه لموقع إلكتروني أو تطوير موقعه الحالي، وحدد الفجوات الرقمية، واقترح عرضًا عمليًا، وقيمة تقديرية بالدولار.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.INTEGER, description: 'درجة الفرصة من 0 إلى 100' },
          opportunityLevel: { type: Type.STRING, description: 'high أو medium أو low' },
          summary: { type: Type.STRING, description: 'ملخص التحليل بالعربية' },
          digitalGaps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'قائمة الفجوات الرقمية المكتشفة',
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'التوصيات المقترحة للنشاط',
          },
          proposedOffer: { type: Type.STRING, description: 'العرض التجاري المقترح' },
          estimatedValueUsd: { type: Type.INTEGER, description: 'القيمة التقديرية للمشروع بالدولار' },
        },
        required: [
          'score',
          'opportunityLevel',
          'summary',
          'digitalGaps',
          'recommendations',
          'proposedOffer',
          'estimatedValueUsd',
        ],
      },
    },
  });

  const data = JSON.parse((response.text ?? '{}').trim()) as {
    score?: number;
    opportunityLevel?: string;
    summary?: string;
    digitalGaps?: string[];
    recommendations?: string[];
    proposedOffer?: string;
    estimatedValueUsd?: number;
  };

  const score = Math.max(10, Math.min(99, Number(data.score) || 75));
  const opp: OpportunityLevel =
    data.opportunityLevel === 'low' || score < 50
      ? 'low'
      : data.opportunityLevel === 'medium' || score < 75
        ? 'medium'
        : 'high';

  return {
    score,
    opportunityLevel: opp,
    research: {
      summary: data.summary || 'تم تحليل النشاط وتحديد أبرز فرص التطوير الرقمي.',
      digitalGaps: Array.isArray(data.digitalGaps) ? data.digitalGaps : [],
      recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
      proposedOffer: data.proposedOffer || 'تصميم وتطوير موقع إلكتروني احترافي متجاوب',
      estimatedValueUsd: Math.max(200, Number(data.estimatedValueUsd) || 800),
      analyzedAt: new Date().toISOString(),
    },
  };
}

export async function auditUrlUxWithGemini(audit: WebsiteAuditResult): Promise<string> {
  const ai = getAiClient();
  const prompt = `
بناءً على الفحص التقني الفعلي التالي للموقع (${audit.url}):
- قابلية الوصول: ${audit.reachable ? 'يعمل' : 'لا يستجيب'}
- HTTPS: ${audit.https ? 'مفعل' : 'غير مفعل'}
- زمن الاستجابة: ${audit.responseTimeMs ?? 0} مللي ثانية
- درجة الأداء: ${audit.performanceScore}/100
- درجة SEO: ${audit.seoScore}/100
- التوافق مع الموبايل: ${audit.mobileFriendly ? 'متوافق' : 'غير متوافق'}
- المشكلات المكتشفة: ${audit.issues.join(' | ') || 'لا توجد مشكلات تقنية حرجة'}

اكتب تقييمًا موجزًا واحترافيًا بالعربية (3 إلى 4 جمل) يشرح لصاحب الموقع كيف تؤثر هذه النتائج على فقدان العملاء، وما التحسين الأهم الذي نقترحه عليه لإقناعه بالتطوير.
`;
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
  });
  return (response.text ?? '').trim();
}

export async function generateOutreachMessage(params: {
  lead: Lead;
  channel: OutreachChannel;
  tone: OutreachTone;
  settings: MersadSettings;
}): Promise<{ subject?: string; body: string }> {
  const ai = getAiClient();
  const toneLabel =
    params.tone === 'friendly'
      ? 'ودي وبسيط وعملي'
      : params.tone === 'direct'
        ? 'مباشر ومختصر جدًا ويركز على النتيجة'
        : 'احترافي واستشاري رصين';

  const channelLabel =
    params.channel === 'whatsapp'
      ? 'رسالة واتساب قصيرة مقسمة لفقرات خفيفة وسهلة القراءة على الموبايل'
      : params.channel === 'email'
        ? 'بريد إلكتروني رسمي مع سطر موضوع جذاب'
        : 'رسالة مباشرة لصفحة فيسبوك أو إنستجرام';

  const findings = [
    ...(params.lead.research?.digitalGaps ?? []),
    ...(params.lead.audit?.issues ?? []),
  ]
    .slice(0, 4)
    .join('، ');

  const prompt = `
اكتب ${channelLabel} بأسلوب ${toneLabel} موجهة إلى "${params.lead.name}" (مجال: ${params.lead.category}، المدينة: ${params.lead.city}).
المعلومات المكتشفة عنهم:
- الموقع: ${params.lead.website || 'لا يوجد موقع إلكتروني'}
- أبرز الملاحظات: ${findings || params.lead.notes || 'فرصة قوية لتطوير الحضور الرقمي وزيادة الحجوزات والمبيعات'}
- العرض المقترح: ${params.lead.research?.proposedOffer || 'إنشاء موقع إلكتروني احترافي متكامل'}

بيانات المرسل:
- الاسم: ${params.settings.senderName} (${params.settings.senderRole})
- الجهة: ${params.settings.agencyName}
- رابط الأعمال: ${params.settings.portfolioUrl || 'متاح عند الطلب'}

أعد النتيجة بصيغة JSON فقط:
{
  "subject": "عنوان الرسالة إذا كانت إيميل أو فارغ",
  "body": "نص الرسالة جاهز للإرسال بدون حشو أو علامات تنصيص زائدة"
}
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          subject: { type: Type.STRING },
          body: { type: Type.STRING },
        },
        required: ['body'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as { subject?: string; body?: string };
  return {
    subject: parsed.subject?.trim() || undefined,
    body: parsed.body?.trim() || `مرحبًا فريق ${params.lead.name}، تواصلنا معكم لمناقشة تطوير حضوركم الرقمي.`,
  };
}

export async function qualifyReplyWithGemini(params: {
  lead: Lead;
  followUp: FollowUpItem;
  clientReply: string;
  settings: MersadSettings;
}): Promise<{
  classification: ReplyClassification;
  recommendedStage: Lead['stage'];
  aiSummary: string;
  suggestedNextReply: string;
}> {
  const ai = getAiClient();
  const prompt = `
أنت وكيل تأهيل المبيعات في نظام MERSAD. العميل "${params.lead.name}" (مجال: ${params.lead.category}) أرسل هذا الرد:
"${params.clientReply}"

صنّف نية العميل ضمن أحد التصنيفات الأربعة فقط:
- hot_interested (مهتم بشدة ومستعد للخطوة التالية أو المكالمة)
- asking_price (يسأل عن السعر أو الباقات أو التفاصيل)
- needs_later (مشغول الآن أو يطلب التواصل لاحقًا)
- not_interested (يرفض العرض أو غير مهتم)

واقترح مرحلة القمع المناسبة (qualified إذا كان مهتمًا أو يسأل عن السعر، replied إذا يحتاج متابعة لاحقًا، archived إذا رفض)، واكتب ملخصًا موجزًا، واكتب الرد التالي المقترح باسم ${params.settings.senderName} من ${params.settings.agencyName} لدفع الصفقة نحو التنفيذ.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          classification: { type: Type.STRING },
          recommendedStage: { type: Type.STRING },
          aiSummary: { type: Type.STRING },
          suggestedNextReply: { type: Type.STRING },
        },
        required: ['classification', 'recommendedStage', 'aiSummary', 'suggestedNextReply'],
      },
    },
  });

  const data = JSON.parse((response.text ?? '{}').trim()) as {
    classification?: string;
    recommendedStage?: string;
    aiSummary?: string;
    suggestedNextReply?: string;
  };

  const allowedClassifications: ReplyClassification[] = [
    'hot_interested',
    'asking_price',
    'needs_later',
    'not_interested',
  ];
  const classification = allowedClassifications.includes(data.classification as ReplyClassification)
    ? (data.classification as ReplyClassification)
    : 'hot_interested';

  const recommendedStage: Lead['stage'] =
    data.recommendedStage === 'archived' || classification === 'not_interested'
      ? 'archived'
      : classification === 'needs_later'
        ? 'replied'
        : 'qualified';

  return {
    classification,
    recommendedStage,
    aiSummary: data.aiSummary || 'تم تحليل رد العميل وتحديث مرحلته في قمع المبيعات.',
    suggestedNextReply:
      data.suggestedNextReply ||
      'شكرًا لتواصلكم! يسعدنا ترتيب مكالمة قصيرة لتوضيح كافة التفاصيل والبدء في النموذج الأولي.',
  };
}

export async function askMersadAssistant(params: {
  message: string;
  state: SystemState;
}): Promise<string> {
  const ai = getAiClient();
  const { leads, campaigns, outreach, followUps, milestones, tests } = params.state;

  const stageCounts = leads.reduce<Record<string, number>>((acc, l) => {
    acc[l.stage] = (acc[l.stage] || 0) + 1;
    return acc;
  }, {});

  const topLeads = [...leads]
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((l) => ({
      name: l.name,
      category: l.category,
      city: l.city,
      score: l.score,
      stage: l.stage,
      hasWebsite: Boolean(l.website),
      isExample: l.isExample,
    }));

  const contextSnapshot = {
    totalLeads: leads.length,
    realLeadsCount: leads.filter((l) => !l.isExample).length,
    exampleLeadsCount: leads.filter((l) => l.isExample).length,
    stageCounts,
    topLeads,
    campaigns: campaigns.map((c) => ({
      name: c.name,
      industry: c.industry,
      location: c.location,
      discoveredCount: c.discoveredCount,
      qualifiedCount: c.qualifiedCount,
      wonCount: c.wonCount,
      status: c.status,
    })),
    outreachPendingApproval: outreach.filter((o) => o.status === 'pending_approval').length,
    outreachSent: outreach.filter((o) => o.status === 'sent').length,
    followUpsPending: followUps.filter((f) => f.status !== 'completed').length,
    milestonesSummary: milestones.map((m) => ({ title: m.title, status: m.status, progress: m.progress })),
    testsSummary: tests.map((t) => ({ name: t.name, status: t.status, message: t.message })),
  };

  const recentChat = params.state.chatHistory
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'المستخدم' : 'مرصاد AI'}: ${m.content}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `${recentChat ? `سياق المحادثة الأخيرة:\n${recentChat}\n\n` : ''}سؤال المستخدم الحالي: ${params.message}`,
    config: {
      systemInstruction: `أنت MERSAD AI — المساعد الذكي المدمج داخل منصة MERSAD (مرصاد).
أجب بالعربية الواضحة والعملية، واعتمد حصريًا على بيانات النظام الحية التالية عند الإجابة عن الأرقام والعملاء والحملات وحالة المشروع والاختبارات:
${JSON.stringify(contextSnapshot, null, 2)}

قواعد مهمة:
- ميّز دائمًا بين العملاء الحقيقيين المكتشفين و"الأمثلة التوضيحية" (isExample: true) بوضوح.
- قدّم توصيات عملية مرتبة بالأولوية بناءً على الأرقام الفعلية فقط.
- إذا سأل المستخدم عن الخطوة التالية، اقترح خطوة محددة مرتبطة بالبيانات (مثل مراجعة الرسائل المعلقة أو تشغيل حملة اكتشاف جديدة أو متابعة عميل ساخن).`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (response.text ?? 'لم أتمكن من صياغة إجابة الآن. حاول مرة أخرى.').trim();
}
