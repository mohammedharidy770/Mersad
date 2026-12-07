import type {
  AuthStatus,
  Lead,
  LeadStage,
  MersadSettings,
  OutreachChannel,
  OutreachMessage,
  OutreachTone,
  OwnerUser,
  ReplyClassification,
  SystemState,
} from '../types/mersad';

let inMemoryAuthToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorizedCallback = handler;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401 && !url.startsWith('/api/auth/login') && !url.startsWith('/api/auth/setup')) {
    onUnauthorizedCallback?.();
  }
  if (!res.ok) {
    throw new Error(data.error || `تعذر إتمام الطلب (${res.status}).`);
  }
  return data;
}

export const api = {
  getAuthStatus: () => request<AuthStatus>('/api/auth/status'),

  setupOwner: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: OwnerUser; state: SystemState }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginOwner: (payload: { email: string; password: string }) =>
    request<{ token: string; user: OwnerUser; state: SystemState }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logoutOwner: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getState: () => request<SystemState>('/api/state'),

  createLead: (payload: Partial<Lead>) =>
    request<{ lead: Lead; state: SystemState }>('/api/leads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateLead: (id: string, payload: Partial<Lead>) =>
    request<{ lead: Lead; state: SystemState }>(`/api/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteLead: (id: string) =>
    request<{ state: SystemState }>(`/api/leads/${id}`, {
      method: 'DELETE',
    }),

  clearExampleLeads: () =>
    request<{ state: SystemState }>('/api/leads/clear-examples', {
      method: 'POST',
    }),

  resetAllData: () =>
    request<{ ok: boolean; state: SystemState }>('/api/system/reset', {
      method: 'POST',
    }),

  createCampaign: (payload: { name: string; industry: string; location: string; targetCount: number }) =>
    request<{ state: SystemState }>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCampaign: (id: string, payload: Record<string, unknown>) =>
    request<{ state: SystemState }>(`/api/campaigns/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteCampaign: (id: string) =>
    request<{ state: SystemState }>(`/api/campaigns/${id}`, {
      method: 'DELETE',
    }),

  discover: (payload: {
    industry: string;
    location: string;
    count: number;
    campaignId?: string;
    autoSave: boolean;
  }) =>
    request<{
      candidates: Array<{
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
      }>;
      searchSummary: string;
      groundingUrls: string[];
      addedCount?: number;
      state?: SystemState;
    }>('/api/discover', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  researchLead: (payload: {
    leadId?: string;
    customBusiness?: {
      name: string;
      category: string;
      city: string;
      website?: string;
      socialUrl?: string;
      notes?: string;
    };
  }) =>
    request<{ lead?: Lead; analysis: unknown; state?: SystemState }>('/api/research', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  auditWebsite: (payload: { url: string; leadId?: string }) =>
    request<{ audit: Lead['audit']; lead?: Lead; state?: SystemState }>('/api/audit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateOutreach: (payload: { leadId: string; channel?: OutreachChannel; tone?: OutreachTone }) =>
    request<{ message: OutreachMessage; state: SystemState }>('/api/outreach/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOutreach: (
    id: string,
    payload: { status?: OutreachMessage['status']; body?: string; subject?: string; notes?: string }
  ) =>
    request<{ message: OutreachMessage; state: SystemState }>(`/api/outreach/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createFollowUp: (payload: { leadId: string; dueAt?: string; channel?: OutreachChannel }) =>
    request<{ state: SystemState }>('/api/followups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  qualifyFollowUp: (id: string, payload: { clientReply?: string; markWon?: boolean }) =>
    request<{ state: SystemState; qualification?: { classification: ReplyClassification; aiSummary: string } }>(
      `/api/followups/${id}/qualify`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  askAssistant: (message: string) =>
    request<{ state: SystemState }>('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  clearAssistant: () =>
    request<{ state: SystemState }>('/api/assistant/clear', {
      method: 'POST',
    }),

  runSystemTests: () =>
    request<{ state: SystemState }>('/api/control/run-tests', {
      method: 'POST',
    }),

  updateMilestone: (id: string, payload: { status?: 'completed' | 'in_progress' | 'planned'; progress?: number }) =>
    request<{ state: SystemState }>(`/api/control/milestones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateSettings: (payload: Partial<MersadSettings>) =>
    request<{ state: SystemState }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const STAGE_LABELS: Record<LeadStage, string> = {
  discovered: 'مكتشف',
  researched: 'تم التحليل',
  outreach_ready: 'رسالة جاهزة',
  contacted: 'تم التواصل',
  replied: 'رد العميل',
  qualified: 'فرصة مؤهلة',
  won: 'عميل فعلي',
  archived: 'مؤرشف',
};

export const STAGE_COLORS: Record<LeadStage, string> = {
  discovered: 'text-zinc-500 dark:text-zinc-400',
  researched: 'text-zinc-700 dark:text-zinc-200',
  outreach_ready: 'text-amber-600 dark:text-amber-400',
  contacted: 'text-zinc-900 dark:text-white',
  replied: 'text-red-500 dark:text-red-400',
  qualified: 'text-red-600 dark:text-red-500 font-semibold',
  won: 'text-emerald-600 dark:text-emerald-400 font-bold',
  archived: 'text-zinc-400 dark:text-zinc-600',
};

export const CHANNEL_LABELS: Record<OutreachChannel, string> = {
  whatsapp: 'واتساب',
  email: 'بريد إلكتروني',
  social: 'تواصل اجتماعي',
};

export const CLASSIFICATION_LABELS: Record<ReplyClassification, string> = {
  hot_interested: 'مهتم بشدة — جاهز للعرض',
  asking_price: 'يسأل عن التكلفة والمدة',
  needs_later: 'يطلب المتابعة لاحقًا',
  not_interested: 'غير مهتم حاليًا',
};

export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildWhatsAppHref(phone?: string, text?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function buildMailtoHref(email?: string, subject?: string, body?: string): string | null {
  if (!email || !email.includes('@')) return null;
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  return `mailto:${email.trim()}?${params.toString()}`;
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
