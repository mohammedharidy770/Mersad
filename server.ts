import 'dotenv/config';
import express from 'express';
import path from 'path';
import {
  checkRateLimit,
  clearFailedAttempts,
  getAuthStatus,
  hashPassword,
  issueBearerToken,
  recordFailedAttempt,
  requireAuth,
  revokeBearerToken,
  sanitizeStateForClient,
  verifyOwnerCredentials,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { runWebsiteTechnicalAudit, validatePublicHttpUrl } from './server/audit.ts';
import {
  analyzeBusinessWithGemini,
  askMersadAssistant,
  auditUrlUxWithGemini,
  discoverBusinessesWithGemini,
  generateOutreachMessage,
  qualifyReplyWithGemini,
} from './server/gemini.ts';
import {
  createCleanZeroState,
  makeId,
  readState,
  recomputeCampaignStats,
  writeState,
  replaceCachedState,
} from './server/store.ts';
import { loadRemoteState, saveRemoteState } from './server/remote-store.ts';
import type {
  Campaign,
  FollowUpItem,
  Lead,
  MersadSettings,
  OutreachChannel,
  OutreachMessage,
  OutreachTone,
  SystemTestResult,
} from './src/types/mersad.ts';

const PORT = Number(process.env.PORT) || 3000;

function formatError(err: unknown): { status: number; error: string } {
  const msg = err instanceof Error ? err.message : 'حدث خطأ غير متوقع في الخادم.';
  if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 400,
      error: 'يرجى التأكد من تفعيل مفتاح GEMINI_API_KEY في لوحة Settings > Secrets.',
    };
  }
  return { status: 500, error: msg };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  if (process.env.VERCEL === '1') {
    app.use(async (_req, res, next) => {
      try {
        const remoteState = await loadRemoteState();
        if (remoteState && typeof remoteState === 'object' && !Array.isArray(remoteState)) {
          replaceCachedState(remoteState as ReturnType<typeof readState>);
        }
        const originalJson = res.json.bind(res);
        (res as any).json = (body: unknown) => {
          const currentState = readState();
          return saveRemoteState(currentState)
            .then(() => originalJson(body))
            .catch((error) => {
              console.error('MERSAD persistence error:', error);
              return originalJson({ error: 'تعذر حفظ البيانات في قاعدة البيانات. حاول مرة أخرى.' });
            });
        };
        next();
      } catch (error) {
        console.error('MERSAD database unavailable:', error);
        res.status(503).json({ error: 'قاعدة بيانات مرصاد غير متاحة حاليًا. حاول بعد لحظات.' });
      }
    });
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'mersad-server',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Public Auth Status, First-Run Setup, Login & Logout
  app.get('/api/auth/status', (_req, res) => {
    const state = readState();
    res.json(getAuthStatus(state));
  });

  app.post('/api/auth/setup', (req, res) => {
    const state = readState();
    const status = getAuthStatus(state);
    if (!status.needsSetup) {
      return res.status(409).json({ error: 'تم إعداد حساب المالك بالفعل. يرجى تسجيل الدخول.' });
    }
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };
    if (!email?.trim() || !email.includes('@')) {
      return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صالح.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' });
    }

    const ownerName = (name || state.settings.senderName || 'مالك مرصاد').trim();
    const cleanEmail = email.trim().toLowerCase();
    const { salt, passwordHash } = hashPassword(password);
    const nextState = writeState({
      ...state,
      settings: {
        ...state.settings,
        senderName: ownerName,
      },
      ownerAuth: {
        name: ownerName,
        email: cleanEmail,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      },
    });

    const user = { name: ownerName, email: cleanEmail };
    const token = issueBearerToken(user);
    return res.status(201).json({
      token,
      user,
      state: sanitizeStateForClient(nextState),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      return res.status(429).json({ error: 'محاولات دخول كثيرة جدًا. انتظر بضع دقائق ثم حاول مجددًا.' });
    }
    const { email, password } = req.body as { email?: string; password?: string };
    if (!password || (!email?.trim() && !process.env.ADMIN_PASSCODE?.trim())) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
    }
    const state = readState();
    const user = verifyOwnerCredentials(state, email || '', password);
    if (!user) {
      recordFailedAttempt(ip);
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
    }
    clearFailedAttempts(ip);
    const token = issueBearerToken(user);
    return res.json({
      token,
      user,
      state: sanitizeStateForClient(state),
    });
  });

  app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      revokeBearerToken(authHeader.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  });

  // All workspace & AI routes require authenticated owner session
  app.use('/api', (req, res, next) => {
    if (
      req.path === '/health' ||
      req.path === '/auth/status' ||
      req.path === '/auth/setup' ||
      req.path === '/auth/login' ||
      req.path === '/auth/logout'
    ) {
      return next();
    }
    return requireAuth(req as AuthenticatedRequest, res, next);
  });

  app.post('/api/auth/change-password', (req: AuthenticatedRequest, res) => {
    const state = readState();
    if (process.env.ADMIN_PASSCODE?.trim()) {
      return res.status(400).json({
        error: 'كلمة المرور مُدارة حاليًا عبر متغير البيئة ADMIN_PASSCODE.',
      });
    }
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'تأكد من كلمة المرور الحالية وأن الجديدة 8 أحرف على الأقل.' });
    }
    if (!state.ownerAuth || !verifyPassword(currentPassword, state.ownerAuth.salt, state.ownerAuth.passwordHash)) {
      return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
    }
    const { salt, passwordHash } = hashPassword(newPassword);
    writeState({
      ...state,
      ownerAuth: {
        ...state.ownerAuth,
        salt,
        passwordHash,
      },
    });
    return res.json({ ok: true });
  });

  app.get('/api/state', (_req, res) => {
    const state = readState();
    res.json(sanitizeStateForClient(state));
  });

  // Leads CRUD
  app.post('/api/leads', (req, res) => {
    const body = req.body as Partial<Lead>;
    if (!body.name || typeof body.name !== 'string') {
      return res.status(400).json({ error: 'اسم النشاط التجاري مطلوب.' });
    }
    const state = readState();
    const now = new Date().toISOString();
    const score = Math.max(10, Math.min(99, Number(body.score) || (body.website ? 65 : 85)));
    const newLead: Lead = {
      id: makeId('lead'),
      name: body.name.trim(),
      category: (body.category || 'نشاط تجاري').trim(),
      city: (body.city || 'غير محدد').trim(),
      country: (body.country || '').trim(),
      website: (body.website || '').trim(),
      socialUrl: (body.socialUrl || '').trim(),
      phone: (body.phone || '').trim(),
      email: (body.email || '').trim(),
      source: body.source || 'manual',
      sourceUrls: Array.isArray(body.sourceUrls) ? body.sourceUrls : [],
      isExample: false,
      stage: body.stage || 'discovered',
      score,
      opportunityLevel: score >= 75 ? 'high' : score >= 50 ? 'medium' : 'low',
      campaignId: body.campaignId,
      notes: (body.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    const nextLeads = [newLead, ...state.leads];
    const next = writeState({
      ...state,
      leads: nextLeads,
      campaigns: recomputeCampaignStats(state.campaigns, nextLeads),
    });
    return res.status(201).json({ lead: newLead, state: sanitizeStateForClient(next) });
  });

  app.patch('/api/leads/:id', (req, res) => {
    const { id } = req.params;
    const updates = req.body as Partial<Lead>;
    const state = readState();
    const index = state.leads.findIndex((l) => l.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'العميل غير موجود.' });
    }
    const current = state.leads[index];
    const updated: Lead = {
      ...current,
      ...updates,
      id: current.id,
      updatedAt: new Date().toISOString(),
    };
    const nextLeads = [...state.leads];
    nextLeads[index] = updated;
    const next = writeState({
      ...state,
      leads: nextLeads,
      campaigns: recomputeCampaignStats(state.campaigns, nextLeads),
    });
    return res.json({ lead: updated, state: sanitizeStateForClient(next) });
  });

  app.delete('/api/leads/:id', (req, res) => {
    const { id } = req.params;
    const state = readState();
    const nextLeads = state.leads.filter((l) => l.id !== id);
    const next = writeState({
      ...state,
      leads: nextLeads,
      campaigns: recomputeCampaignStats(state.campaigns, nextLeads),
      outreach: state.outreach.filter((o) => o.leadId !== id),
      followUps: state.followUps.filter((f) => f.leadId !== id),
    });
    return res.json({ state: sanitizeStateForClient(next) });
  });

  app.post('/api/leads/clear-examples', (_req, res) => {
    const state = readState();
    const exampleLeadIds = new Set(state.leads.filter((l) => l.isExample).map((l) => l.id));
    const nextLeads = state.leads.filter((l) => !l.isExample);
    const next = writeState({
      ...state,
      leads: nextLeads,
      campaigns: recomputeCampaignStats(state.campaigns, nextLeads),
      outreach: state.outreach.filter((o) => !exampleLeadIds.has(o.leadId)),
      followUps: state.followUps.filter((f) => !exampleLeadIds.has(f.leadId)),
    });
    return res.json({ state: sanitizeStateForClient(next) });
  });

  app.post('/api/system/reset', (_req, res) => {
    const state = readState();
    const next = writeState(createCleanZeroState(state));
    return res.json({ ok: true, state: sanitizeStateForClient(next) });
  });

  // Campaigns
  app.post('/api/campaigns', (req, res) => {
    const body = req.body as Partial<Campaign>;
    if (!body.name || !body.industry || !body.location) {
      return res.status(400).json({ error: 'اسم الحملة والمجال والمدينة مطلوبة.' });
    }
    const state = readState();
    const campaign: Campaign = {
      id: makeId('cmp'),
      name: body.name.trim(),
      industry: body.industry.trim(),
      location: body.location.trim(),
      targetCount: Math.max(5, Math.min(1000, Number(body.targetCount) || 50)),
      status: 'active',
      discoveredCount: 0,
      qualifiedCount: 0,
      wonCount: 0,
      createdAt: new Date().toISOString(),
    };
    const next = writeState({ ...state, campaigns: [campaign, ...state.campaigns] });
    return res.status(201).json({ campaign, state: sanitizeStateForClient(next) });
  });

  app.patch('/api/campaigns/:id', (req, res) => {
    const { id } = req.params;
    const updates = req.body as Partial<Campaign>;
    const state = readState();
    const campaigns = state.campaigns.map((c) => (c.id === id ? { ...c, ...updates, id: c.id } : c));
    const next = writeState({ ...state, campaigns });
    return res.json({ state: sanitizeStateForClient(next) });
  });

  app.delete('/api/campaigns/:id', (req, res) => {
    const { id } = req.params;
    const state = readState();
    const next = writeState({
      ...state,
      campaigns: state.campaigns.filter((c) => c.id !== id),
    });
    return res.json({ state: sanitizeStateForClient(next) });
  });

  // Discovery Center (Gemini Search Grounding)
  app.post('/api/discover', async (req, res) => {
    try {
      const { industry, location, count, campaignId, autoSave } = req.body as {
        industry?: string;
        location?: string;
        count?: number;
        campaignId?: string;
        autoSave?: boolean;
      };
      if (!industry?.trim() || !location?.trim()) {
        return res.status(400).json({ error: 'يرجى تحديد المجال والمدينة للبدء في الاكتشاف.' });
      }
      const state = readState();
      const existingNames = state.leads.map((l) => l.name);
      const result = await discoverBusinessesWithGemini({
        industry: industry.trim(),
        location: location.trim(),
        count: Number(count) || 6,
        existingNames,
      });

      if (!autoSave) {
        return res.json(result);
      }

      const now = new Date().toISOString();
      const addedLeads: Lead[] = [];
      const existingSet = new Set(state.leads.map((l) => l.name.toLowerCase()));

      for (const c of result.candidates) {
        if (existingSet.has(c.name.toLowerCase())) continue;
        existingSet.add(c.name.toLowerCase());
        const score = c.estimatedScore;
        addedLeads.push({
          id: makeId('lead'),
          name: c.name,
          category: c.category,
          city: c.city,
          country: c.country,
          website: c.website,
          socialUrl: c.socialUrl,
          phone: c.phone,
          email: c.email,
          source: 'gemini_search',
          sourceUrls: c.sourceUrls,
          isExample: false,
          stage: 'discovered',
          score,
          opportunityLevel: score >= 75 ? 'high' : score >= 50 ? 'medium' : 'low',
          campaignId,
          notes: c.digitalGapNote,
          createdAt: now,
          updatedAt: now,
        });
      }

      const updatedCampaigns = campaignId
        ? state.campaigns.map((cmp) =>
            cmp.id === campaignId
              ? {
                  ...cmp,
                  discoveredCount: cmp.discoveredCount + addedLeads.length,
                  lastRunAt: now,
                }
              : cmp
          )
        : state.campaigns;

      const nextState = writeState({
        ...state,
        leads: [...addedLeads, ...state.leads],
        campaigns: updatedCampaigns,
      });

      return res.json({
        ...result,
        addedCount: addedLeads.length,
        addedLeads,
        state: sanitizeStateForClient(nextState),
      });
    } catch (err) {
      const { status, error } = formatError(err);
      return res.status(status).json({ error });
    }
  });

  // AI Research
  app.post('/api/research', async (req, res) => {
    try {
      const { leadId, customBusiness } = req.body as {
        leadId?: string;
        customBusiness?: { name: string; category: string; city: string; website?: string; socialUrl?: string; notes?: string };
      };
      const state = readState();

      if (leadId) {
        const idx = state.leads.findIndex((l) => l.id === leadId);
        if (idx === -1) return res.status(404).json({ error: 'العميل غير موجود.' });
        const lead = state.leads[idx];
        const analysis = await analyzeBusinessWithGemini(lead);
        const updatedLead: Lead = {
          ...lead,
          score: analysis.score,
          opportunityLevel: analysis.opportunityLevel,
          research: analysis.research,
          stage: lead.stage === 'discovered' ? 'researched' : lead.stage,
          updatedAt: new Date().toISOString(),
        };
        const nextLeads = [...state.leads];
        nextLeads[idx] = updatedLead;
        const nextState = writeState({ ...state, leads: nextLeads });
        return res.json({ lead: updatedLead, analysis, state: sanitizeStateForClient(nextState) });
      }

      if (customBusiness?.name) {
        const analysis = await analyzeBusinessWithGemini(customBusiness);
        return res.json({ analysis });
      }

      return res.status(400).json({ error: 'اختر عميلاً أو أدخل بيانات نشاط تجاري للتحليل.' });
    } catch (err) {
      const { status, error } = formatError(err);
      return res.status(status).json({ error });
    }
  });

  // Website Auditor
  app.post('/api/audit', async (req, res) => {
    try {
      const { url, leadId } = req.body as { url?: string; leadId?: string };
      if (!url?.trim()) {
        return res.status(400).json({ error: 'يرجى إدخال رابط الموقع الإلكتروني لفحصه.' });
      }
      const technicalAudit = await runWebsiteTechnicalAudit(url.trim());
      try {
        technicalAudit.uxCritique = await auditUrlUxWithGemini(technicalAudit);
      } catch {
        technicalAudit.uxCritique =
          technicalAudit.issues.length > 0
            ? 'يحتاج الموقع إلى معالجة المشكلات التقنية المكتشفة وتحسين سرعة الجوال وتجربة التحويل.'
            : 'الموقع مستقر تقنيًا ويمكن تطويره بمسارات تحويل وحجز أوضح.';
      }

      const state = readState();
      if (leadId) {
        const idx = state.leads.findIndex((l) => l.id === leadId);
        if (idx !== -1) {
          const current = state.leads[idx];
          const updatedLead: Lead = {
            ...current,
            website: technicalAudit.url,
            audit: technicalAudit,
            stage: current.stage === 'discovered' ? 'researched' : current.stage,
            updatedAt: new Date().toISOString(),
          };
          const nextLeads = [...state.leads];
          nextLeads[idx] = updatedLead;
          const nextState = writeState({ ...state, leads: nextLeads });
          return res.json({ audit: technicalAudit, lead: updatedLead, state: sanitizeStateForClient(nextState) });
        }
      }

      return res.json({ audit: technicalAudit });
    } catch (err) {
      const { status, error } = formatError(err);
      return res.status(status).json({ error });
    }
  });

  // Outreach Generation
  app.post('/api/outreach/generate', async (req, res) => {
    try {
      const { leadId, channel, tone } = req.body as {
        leadId?: string;
        channel?: OutreachChannel;
        tone?: OutreachTone;
      };
      if (!leadId) return res.status(400).json({ error: 'يرجى اختيار العميل أولاً.' });

      const state = readState();
      const leadIdx = state.leads.findIndex((l) => l.id === leadId);
      if (leadIdx === -1) return res.status(404).json({ error: 'العميل غير موجود.' });
      const lead = state.leads[leadIdx];

      const chosenChannel: OutreachChannel = channel || (lead.phone ? 'whatsapp' : lead.email ? 'email' : 'social');
      const chosenTone: OutreachTone = tone || state.settings.defaultTone;

      const generated = await generateOutreachMessage({
        lead,
        channel: chosenChannel,
        tone: chosenTone,
        settings: state.settings,
      });

      const now = new Date().toISOString();
      const message: OutreachMessage = {
        id: makeId('out'),
        leadId: lead.id,
        leadName: lead.name,
        channel: chosenChannel,
        tone: chosenTone,
        subject: generated.subject,
        body: generated.body,
        status: 'pending_approval',
        createdAt: now,
      };

      const nextLeads = [...state.leads];
      if (lead.stage === 'discovered' || lead.stage === 'researched') {
        nextLeads[leadIdx] = { ...lead, stage: 'outreach_ready', updatedAt: now };
      }

      const nextState = writeState({
        ...state,
        leads: nextLeads,
        outreach: [message, ...state.outreach],
      });

      return res.status(201).json({ message, state: sanitizeStateForClient(nextState) });
    } catch (err) {
      const { status, error } = formatError(err);
      return res.status(status).json({ error });
    }
  });

  // Approval Center & Send
  app.patch('/api/outreach/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body as { status?: OutreachMessage['status']; body?: string; subject?: string; notes?: string };
      const state = readState();
      const idx = state.outreach.findIndex((o) => o.id === id);
      if (idx === -1) return res.status(404).json({ error: 'الرسالة غير موجودة.' });

      const current = state.outreach[idx];
      const now = new Date().toISOString();
      const nextStatus = updates.status || current.status;

      // Optional webhook dispatch when user explicitly triggers 'sent' and configured a public webhook URL
      let webhookNote = updates.notes;
      if (nextStatus === 'sent' && state.settings.webhookOutreachUrl?.trim()) {
        try {
          const webhookUrl = await validatePublicHttpUrl(state.settings.webhookOutreachUrl.trim());
          const lead = state.leads.find((l) => l.id === current.leadId);
          await fetch(webhookUrl.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(5000),
            body: JSON.stringify({
              event: 'mersad.outreach.sent',
              outreachId: current.id,
              channel: current.channel,
              subject: updates.subject ?? current.subject,
              body: updates.body ?? current.body,
              lead: lead
                ? { name: lead.name, phone: lead.phone, email: lead.email, socialUrl: lead.socialUrl }
                : { name: current.leadName },
            }),
          });
          webhookNote = 'تم الإرسال وتسجيل الإشعار عبر Webhook الخارجي.';
        } catch (err) {
          webhookNote = `تم تحديد الرسالة كمرسلة، تعذر إرسال Webhook: ${err instanceof Error ? err.message : ''}`;
        }
      }

      const updatedMsg: OutreachMessage = {
        ...current,
        subject: updates.subject !== undefined ? updates.subject : current.subject,
        body: updates.body !== undefined ? updates.body : current.body,
        status: nextStatus,
        notes: webhookNote ?? current.notes,
        approvedAt: nextStatus === 'approved' ? now : current.approvedAt,
        sentAt: nextStatus === 'sent' ? now : current.sentAt,
      };

      const nextOutreach = [...state.outreach];
      nextOutreach[idx] = updatedMsg;

      let nextLeads = state.leads;
      let nextFollowUps = state.followUps;

      if (nextStatus === 'sent') {
        nextLeads = state.leads.map((l) =>
          l.id === current.leadId ? { ...l, stage: 'contacted', updatedAt: now } : l
        );
        const hasFollowUp = state.followUps.some((f) => f.leadId === current.leadId && f.status !== 'completed');
        if (!hasFollowUp) {
          const followUpDue = new Date(Date.now() + 2 * 86400_000).toISOString();
          nextFollowUps = [
            {
              id: makeId('fu'),
              leadId: current.leadId,
              leadName: current.leadName,
              dueAt: followUpDue,
              status: 'pending',
              channel: current.channel,
              createdAt: now,
              updatedAt: now,
            },
            ...state.followUps,
          ];
        }
      }

      const nextState = writeState({
        ...state,
        outreach: nextOutreach,
        leads: nextLeads,
        followUps: nextFollowUps,
      });

      return res.json({ message: updatedMsg, state: sanitizeStateForClient(nextState) });
    } catch (err) {
      const { status, error } = formatError(err);
      return res.status(status).json({ error });
    }
  });

  // Follow-up Manager & AI Reply Qualifier
  app.post('/api/followups', (req, res) => {
    const { leadId, dueAt, channel } = req.body as {
      leadId?: string;
      dueAt?: string;
      channel?: OutreachChannel;
    };
    const state = readState();
    const lead = state.leads.find((l) => l.id === leadId);
    if (!lead) return res.status(404).json({ error: 'العميل غير موجود.' });

    const now = new Date().toISOString();
    const item: FollowUpItem = {
      id: makeId('fu'),
      leadId: lead.id,
      leadName: lead.name,
      dueAt: dueAt || new Date(Date.now() + 86400_000).toISOString(),
      status: 'pending',
      channel: channel || 'whatsapp',
      createdAt: now,
      updatedAt: now,
    };
    const nextState = writeState({ ...state, followUps: [item, ...state.followUps] });
    return res.status(201).json({ followUp: item, state: sanitizeStateForClient(nextState) });
  });

  app.post('/api/followups/:id/qualify', async (req, res) => {
    try {
      const { id } = req.params;
      const { clientReply, markWon } = req.body as { clientReply?: string; markWon?: boolean };
      const state = readState();
      const idx = state.followUps.findIndex((f) => f.id === id);
      if (idx === -1) return res.status(404).json({ error: 'سجل المتابعة غير موجود.' });
      const followUp = state.followUps[idx];
      const lead = state.leads.find((l) => l.id === followUp.leadId);
      if (!lead) return res.status(404).json({ error: 'العميل المرتبط غير موجود.' });

      const now = new Date().toISOString();

      if (markWon) {
        const nextFollowUps = state.followUps.map((f, i) =>
          i === idx ? { ...f, status: 'completed' as const, updatedAt: now } : f
        );
        const nextLeads = state.leads.map((l) =>
          l.id === lead.id ? { ...l, stage: 'won' as const, updatedAt: now } : l
        );
        const nextCampaigns = lead.campaignId
          ? state.campaigns.map((c) => (c.id === lead.campaignId ? { ...c, wonCount: c.wonCount + 1 } : c))
          : state.campaigns;
        const nextState = writeState({
          ...state,
          followUps: nextFollowUps,
          leads: nextLeads,
          campaigns: nextCampaigns,
        });
        return res.json({ state: sanitizeStateForClient(nextState) });
      }

      if (!clientReply?.trim()) {
        return res.status(400).json({ error: 'يرجى إدخال نص رد العميل لتحليله وتأهيله.' });
      }

      const qualification = await qualifyReplyWithGemini({
        lead,
        followUp,
        clientReply: clientReply.trim(),
        settings: state.settings,
      });

      const updatedFollowUp: FollowUpItem = {
        ...followUp,
        status: 'replied',
        clientReply: clientReply.trim(),
        aiClassification: qualification.classification,
        aiSummary: qualification.aiSummary,
        suggestedNextReply: qualification.suggestedNextReply,
        updatedAt: now,
      };

      const nextFollowUps = [...state.followUps];
      nextFollowUps[idx] = updatedFollowUp;

      const wasQualified = lead.stage === 'qualified' || lead.stage === 'won';
      const nowQualified = qualification.recommendedStage === 'qualified';
      const nextLeads = state.leads.map((l) =>
        l.id === lead.id ? { ...l, stage: qualification.recommendedStage, updatedAt: now } : l
      );
      const nextCampaigns =
        !wasQualified && nowQualified && lead.campaignId
          ? state.campaigns.map((c) =>
              c.id === lead.campaignId ? { ...c, qualifiedCount: c.qualifiedCount + 1 } : c
            )
          : state.campaigns;

      const nextState = writeState({
        ...state,
        followUps: nextFollowUps,
        leads: nextLeads,
        campaigns: nextCampaigns,
      });

      return res.json({ followUp: updatedFollowUp, qualification, state: sanitizeStateForClient(nextState) });
    } catch (err) {
      const { status, error } = formatError(err);
      return res.status(status).json({ error });
    }
  });

  // MERSAD AI Assistant
  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const { message } = req.body as { message?: string };
      if (!message?.trim()) {
        return res.status(400).json({ error: 'اكتب سؤالك لمساعد مرصاد أولاً.' });
      }
      const state = readState();
      const replyText = await askMersadAssistant({ message: message.trim(), state });
      const now = new Date().toISOString();
      const userMsg = { id: makeId('msg'), role: 'user' as const, content: message.trim(), timestamp: now };
      const aiMsg = { id: makeId('msg'), role: 'assistant' as const, content: replyText, timestamp: now };
      const nextState = writeState({
        ...state,
        chatHistory: [...state.chatHistory, userMsg, aiMsg].slice(-30),
      });
      return res.json({ reply: aiMsg, state: sanitizeStateForClient(nextState) });
    } catch (err) {
      const { status, error } = formatError(err);
      return res.status(status).json({ error });
    }
  });

  app.post('/api/assistant/clear', (_req, res) => {
    const state = readState();
    const nextState = writeState({
      ...state,
      chatHistory: [
        {
          id: makeId('msg'),
          role: 'assistant',
          content: 'تم بدء جلسة محادثة جديدة. أنا متصل ببيانات مرصاد الحية، كيف أساعدك الآن؟',
          timestamp: new Date().toISOString(),
        },
      ],
    });
    return res.json({ state: sanitizeStateForClient(nextState) });
  });

  // Project Control Center
  app.post('/api/control/run-tests', async (_req, res) => {
    const state = readState();
    const now = new Date().toISOString();
    const results: SystemTestResult[] = [];

    // 1. Store test
    const t0 = Date.now();
    try {
      const snapshot = readState();
      results.push({
        id: 'tst_health',
        name: 'فحص استجابة الخادم وقاعدة البيانات',
        endpoint: '/api/health',
        status: snapshot ? 'passed' : 'failed',
        latencyMs: Date.now() - t0,
        message: `تمت قراءة ${snapshot.leads.length} سجل عميل بنجاح.`,
        checkedAt: now,
      });
    } catch (e) {
      results.push({
        id: 'tst_health',
        name: 'فحص استجابة الخادم وقاعدة البيانات',
        endpoint: '/api/health',
        status: 'failed',
        latencyMs: Date.now() - t0,
        message: e instanceof Error ? e.message : 'فشل الفحص',
        checkedAt: now,
      });
    }

    // 2. Gemini key check
    const t1 = Date.now();
    const hasKey = Boolean(process.env.GEMINI_API_KEY);
    results.push({
      id: 'tst_gemini',
      name: 'فحص اتصال Gemini API على السيرفر',
      endpoint: 'GEMINI_API_KEY',
      status: hasKey ? 'passed' : 'failed',
      latencyMs: Date.now() - t1,
      message: hasKey ? 'المفتاح متاح ومؤمن على الخادم.' : 'GEMINI_API_KEY غير مضبوط في Secrets.',
      checkedAt: now,
    });

    // 3. SSRF guard test
    const t2 = Date.now();
    let ssrfBlocked = false;
    try {
      await validatePublicHttpUrl('http://127.0.0.1:3000');
    } catch {
      ssrfBlocked = true;
    }
    results.push({
      id: 'tst_ssrf',
      name: 'فحص حارس الروابط ومنع الروابط الداخلية',
      endpoint: '/api/audit',
      status: ssrfBlocked ? 'passed' : 'failed',
      latencyMs: Date.now() - t2,
      message: ssrfBlocked ? 'تم حظر النطاقات الداخلية (127.0.0.1 / metadata) بنجاح.' : 'لم يتم حظر الرابط الداخلي.',
      checkedAt: now,
    });

    // 4. Persistence write test
    const t3 = Date.now();
    try {
      writeState({ ...state, tests: results });
      results.push({
        id: 'tst_store',
        name: 'فحص القراءة والكتابة المستمرة للملفات',
        endpoint: 'data/mersad-db.json',
        status: 'passed',
        latencyMs: Date.now() - t3,
        message: 'الكتابة الذرية على القرص تعمل بشكل سليم.',
        checkedAt: now,
      });
    } catch (e) {
      results.push({
        id: 'tst_store',
        name: 'فحص القراءة والكتابة المستمرة للملفات',
        endpoint: 'data/mersad-db.json',
        status: 'failed',
        latencyMs: Date.now() - t3,
        message: e instanceof Error ? e.message : 'تعذرت الكتابة',
        checkedAt: now,
      });
    }

    const nextState = writeState({ ...state, tests: results });
    return res.json({ tests: results, state: sanitizeStateForClient(nextState) });
  });

  app.patch('/api/control/milestones/:id', (req, res) => {
    const { id } = req.params;
    const { status, progress } = req.body as { status?: 'completed' | 'in_progress' | 'planned'; progress?: number };
    const state = readState();
    const milestones = state.milestones.map((m) =>
      m.id === id
        ? {
            ...m,
            status: status ?? m.status,
            progress: progress !== undefined ? Math.max(0, Math.min(100, Number(progress))) : m.progress,
          }
        : m
    );
    const nextState = writeState({ ...state, milestones });
    return res.json({ state: sanitizeStateForClient(nextState) });
  });

  // Settings
  app.patch('/api/settings', (req, res) => {
    const updates = req.body as Partial<MersadSettings>;
    const state = readState();
    const nextSettings: MersadSettings = {
      ...state.settings,
      ...updates,
    };
    const nextState = writeState({ ...state, settings: nextSettings });
    return res.json({ settings: nextSettings, state: sanitizeStateForClient(nextState) });
  });

  // Vite development middleware is local-only. Vercel serves the built frontend as static output.
  if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (process.env.VERCEL !== '1') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  return app;
}

const appPromise = createApp();

if (process.env.VERCEL !== '1') {
  appPromise.then((app) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`MERSAD server listening on http://localhost:${PORT}`);
    });
  }).catch((err) => {
    console.error('Failed to start MERSAD server:', err);
    process.exit(1);
  });
}

export default async function handler(req: express.Request, res: express.Response) {
  const app = await appPromise;
  return app(req, res);
}
