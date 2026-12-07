import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  Campaign,
  FollowUpItem,
  Lead,
  MersadSettings,
  OutreachMessage,
  ProjectMilestone,
  SystemState,
  SystemTestResult,
} from '../src/types/mersad.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'mersad-db.json');

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function createInitialState(): SystemState {
  const now = new Date().toISOString();
  const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
  const yesterday = new Date(Date.now() - 86400_000).toISOString();
  const tomorrow = new Date(Date.now() + 86400_000).toISOString();

  const campaigns: Campaign[] = [
    {
      id: 'cmp_dental_demo',
      name: 'حملة عيادات الأسنان — مثال توضيحي',
      industry: 'عيادات أسنان',
      location: 'القاهرة',
      targetCount: 50,
      status: 'active',
      discoveredCount: 2,
      qualifiedCount: 1,
      wonCount: 0,
      lastRunAt: oneHourAgo,
      createdAt: yesterday,
    },
    {
      id: 'cmp_rest_demo',
      name: 'حملة المطاعم والكافيهات — مثال توضيحي',
      industry: 'مطاعم وكافيهات',
      location: 'الرياض',
      targetCount: 100,
      status: 'active',
      discoveredCount: 3,
      qualifiedCount: 1,
      wonCount: 1,
      lastRunAt: oneHourAgo,
      createdAt: yesterday,
    },
  ];

  const leads: Lead[] = [
    {
      id: 'lead_dental_demo',
      name: 'عيادة أسنان افتراضية',
      category: 'عيادات ومراكز طبية',
      city: 'القاهرة',
      country: 'مصر',
      website: '',
      socialUrl: 'https://facebook.com/example-dental-clinic',
      phone: '+20 100 000 0000',
      email: '',
      source: 'sample_demo',
      isExample: true,
      stage: 'outreach_ready',
      score: 87,
      opportunityLevel: 'high',
      campaignId: 'cmp_dental_demo',
      notes: 'مثال توضيحي مطابق لدراسة الحالة في مواصفات النظام — وليس بيانات عميل حقيقي.',
      research: {
        summary:
          'لا يوجد موقع إلكتروني معروف للعيادة. النشاط يعتمد حاليًا على صفحات التواصل الاجتماعي فقط مما يضيّع فرص الحجز المباشر والظهور في محركات البحث.',
        digitalGaps: [
          'لا يوجد موقع إلكتروني معروف.',
          'النشاط يعتمد على صفحات التواصل الاجتماعي فقط.',
          'لا يوجد نظام حجز مواعيد إلكتروني أو جدول أطباء منظم.',
          'توجد فرصة واضحة لتحسين الحضور الرقمي وبناء ثقة المرضى.',
        ],
        recommendations: [
          'إنشاء موقع احترافي للعيادة يتضمن الخدمات والحجز الإلكتروني ومعلومات التواصل.',
          'إضافة صفحة قبل وبعد النتائج وشهادات المرضى.',
          'ربط الحجز مباشرة بالواتساب وتنبيهات المواعيد.',
        ],
        proposedOffer: 'موقع عيادة متكامل + نظام حجز إلكتروني + تهيئة SEO محلي',
        estimatedValueUsd: 950,
        analyzedAt: oneHourAgo,
      },
      createdAt: yesterday,
      updatedAt: oneHourAgo,
    },
    {
      id: 'lead_rest_demo_1',
      name: 'مطعم ومشويات النخيل (مثال توضيحي)',
      category: 'مطاعم',
      city: 'الرياض',
      country: 'السعودية',
      website: '',
      socialUrl: 'https://instagram.com/example-nakheel-grill',
      phone: '+966 50 000 0001',
      email: 'info@example-nakheel.test',
      source: 'sample_demo',
      isExample: true,
      stage: 'qualified',
      score: 91,
      opportunityLevel: 'high',
      campaignId: 'cmp_rest_demo',
      notes: 'مثال توضيحي: رد العميل مهتم بالمنيو الرقمي والطلبات المباشرة لتقليل عمولات التطبيقات.',
      research: {
        summary: 'المطعم نشط على إنستجرام لكنه يفتقد موقعًا خاصًا بالمنيو الرقمي والطلبات المباشرة بدون عمولة.',
        digitalGaps: [
          'غياب موقع إلكتروني ومنيو تفاعلي سريع.',
          'اعتماد كامل على تطبيقات التوصيل ذات العمولات المرتفعة.',
          'صعوبة العثور على الفروع وأوقات العمل عبر جوجل.',
        ],
        recommendations: [
          'بناء موقع سريع مع منيو QR وطلب مباشر عبر الواتساب.',
          'إضافة خريطة الفروع وتقييمات الزوار.',
        ],
        proposedOffer: 'موقع مطعم مع منيو رقمي تفاعلي وطلب مباشر',
        estimatedValueUsd: 1200,
        analyzedAt: oneHourAgo,
      },
      createdAt: yesterday,
      updatedAt: now,
    },
    {
      id: 'lead_rest_demo_2',
      name: 'مخبوزات وقهوة الصباح (مثال توضيحي)',
      category: 'كافيهات ومخابز',
      city: 'جدة',
      country: 'السعودية',
      website: 'https://example.org',
      socialUrl: '',
      phone: '+966 55 000 0002',
      email: 'hello@example.org',
      source: 'sample_demo',
      isExample: true,
      stage: 'won',
      score: 84,
      opportunityLevel: 'high',
      campaignId: 'cmp_rest_demo',
      notes: 'مثال توضيحي لعميل تم تحويله من قمع المتابعة إلى صفقة فعلية.',
      createdAt: yesterday,
      updatedAt: now,
    },
  ];

  const outreach: OutreachMessage[] = [
    {
      id: 'out_dental_demo',
      leadId: 'lead_dental_demo',
      leadName: 'عيادة أسنان افتراضية',
      channel: 'whatsapp',
      tone: 'professional',
      body:
        'السلام عليكم فريق عيادة أسنان افتراضية،\nلاحظنا تميز حضوركم على منصات التواصل الاجتماعي، لكن عدم وجود موقع إلكتروني رسمي ونظام حجز أونلاين قد يفوّت على العيادة مرضى يبحثون عبر جوجل يوميًا.\nنقدر نجهز لكم نموذجًا أوليًا مجانيًا لموقع عيادة متكامل يشمل الخدمات، الحجز الإلكتروني، وربط الواتساب خلال أيام.\nهل يناسبكم نرسل لكم التصور المبدئي؟',
      status: 'pending_approval',
      createdAt: oneHourAgo,
    },
  ];

  const followUps: FollowUpItem[] = [
    {
      id: 'fu_rest_demo_1',
      leadId: 'lead_rest_demo_1',
      leadName: 'مطعم ومشويات النخيل (مثال توضيحي)',
      dueAt: tomorrow,
      status: 'replied',
      channel: 'whatsapp',
      clientReply: 'أهلاً بك، فعلاً بندور على حل للمنيو والطلب المباشر. ممكن نعرف التكلفة والمدة المتوقعة؟',
      aiClassification: 'asking_price',
      aiSummary: 'العميل مهتم ويسأل مباشرة عن التكلفة والمدة — فرصة تأهيل عالية.',
      suggestedNextReply:
        'أهلاً بحضرتك! يسعدنا جدًا التعاون معاكم. باقة موقع المطعم مع المنيو الرقمي ونظام الطلب المباشر بتتراوح بين 750 إلى 1200 دولار حسب الفروع، والتنفيذ بيتم خلال 7 إلى 10 أيام عمل فقط. تحب نعمل مكالمة سريعة 10 دقائق بكرة نعرض فيها نموذج مشابه لمطاعم في الرياض؟',
      createdAt: yesterday,
      updatedAt: oneHourAgo,
    },
  ];

  const milestones: ProjectMilestone[] = [
    {
      id: 'ms_discovery',
      phase: 'المرحلة 1',
      title: 'محرك الاكتشاف عبر بحث جوجل (Gemini Search Grounding)',
      description: 'اكتشاف الأنشطة التجارية الحقيقية وجمع بياناتها ومصادرها.',
      status: 'completed',
      progress: 100,
    },
    {
      id: 'ms_auditor',
      phase: 'المرحلة 2',
      title: 'فاحص المواقع و PageSpeed Insights',
      description: 'فحص سرعة الموقع، SSL، تجربة الموبايل، والـ SEO مع تحليل الذكاء الاصطناعي.',
      status: 'completed',
      progress: 100,
    },
    {
      id: 'ms_funnel',
      phase: 'المرحلة 3',
      title: 'قمع التأهيل والمراجعة البشرية (Outreach & Approval)',
      description: 'توليد رسائل مخصصة ومراجعتها قبل الإرسال ثم تصنيف الردود بالذكاء الاصطناعي.',
      status: 'completed',
      progress: 100,
    },
    {
      id: 'ms_webhooks',
      phase: 'المرحلة 4',
      title: 'الربط التلقائي مع WhatsApp Business API / Email Webhook',
      description: 'إمكانية ربط Webhook خارجي في الإعدادات لأتمتة الإرسال الرسمي.',
      status: 'in_progress',
      progress: 75,
    },
  ];

  const tests: SystemTestResult[] = [
    {
      id: 'tst_health',
      name: 'فحص استجابة الخادم وقاعدة البيانات',
      endpoint: '/api/health',
      status: 'untested',
    },
    {
      id: 'tst_gemini',
      name: 'فحص اتصال Gemini API على السيرفر',
      endpoint: 'GEMINI_API_KEY',
      status: 'untested',
    },
    {
      id: 'tst_ssrf',
      name: 'فحص حارس الروابط ومنع الروابط الداخلية',
      endpoint: '/api/audit',
      status: 'untested',
    },
    {
      id: 'tst_store',
      name: 'فحص القراءة والكتابة المستمرة للملفات',
      endpoint: 'data/mersad-db.json',
      status: 'untested',
    },
  ];

  const settings: MersadSettings = {
    agencyName: 'مرصاد للحلول الرقمية',
    senderName: 'فريق مرصاد',
    senderRole: 'مطور ومستشار مواقع إلكترونية',
    portfolioUrl: 'https://example.com/portfolio',
    defaultTone: 'professional',
    autoDraftOutreach: true,
    autoQualifyReplies: true,
    theme: 'dark',
    webhookOutreachUrl: '',
  };

  const chatHistory = [
    {
      id: 'chat_welcome',
      role: 'assistant' as const,
      content:
        'مرحبًا بك في MERSAD AI. أنا متصل مباشرة بقاعدة بيانات النظام الحالية (العملاء، الحملات، فحوصات المواقع، الموافقات، والمتابعات). اسألني مثلًا: "ما هي أفضل الفرص المتاحة الآن؟" أو "اقترح لي الخطوة التالية".',
      timestamp: now,
    },
  ];

  return {
    leads,
    campaigns,
    outreach,
    followUps,
    milestones,
    tests,
    settings,
    chatHistory,
  };
}

let cachedState: SystemState | null = null;

export function readState(): SystemState {
  if (cachedState) {
    return cachedState;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      const initial = createInitialState();
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      cachedState = initial;
      return cachedState;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as SystemState;
    cachedState = parsed;
    return cachedState;
  } catch {
    const fallback = createInitialState();
    cachedState = fallback;
    return cachedState;
  }
}

export function replaceCachedState(nextState: SystemState): SystemState {
  cachedState = nextState;
  return cachedState;
}

export function writeState(nextState: SystemState): SystemState {
  cachedState = nextState;
  if (process.env.VERCEL === '1') {
    return cachedState;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
  return cachedState;
}

export function createCleanZeroState(existing: SystemState): SystemState {
  const now = new Date().toISOString();
  return {
    leads: [],
    campaigns: [],
    outreach: [],
    followUps: [],
    milestones: existing.milestones,
    tests: existing.tests.map((t) => ({
      id: t.id,
      name: t.name,
      endpoint: t.endpoint,
      status: 'untested' as const,
    })),
    settings: existing.settings,
    ownerAuth: existing.ownerAuth,
    chatHistory: [
      {
        id: makeId('msg'),
        role: 'assistant',
        content:
          'تم تصفير جميع البيانات بنجاح. قاعدة بيانات مرصاد فارغة وجاهزة الآن للبدء بعملائك وحملاتك الحقيقية من الصفر.',
        timestamp: now,
      },
    ],
  };
}

export function recomputeCampaignStats(campaigns: Campaign[], leads: Lead[]): Campaign[] {
  return campaigns.map((cmp) => {
    const linked = leads.filter((l) => l.campaignId === cmp.id);
    return {
      ...cmp,
      discoveredCount: linked.length,
      qualifiedCount: linked.filter((l) => l.stage === 'qualified' || l.stage === 'won').length,
      wonCount: linked.filter((l) => l.stage === 'won').length,
    };
  });
}
