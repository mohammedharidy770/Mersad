export type NavSection =
  | 'dashboard'
  | 'discovery'
  | 'leads'
  | 'campaigns'
  | 'research'
  | 'auditor'
  | 'outreach'
  | 'approvals'
  | 'followups'
  | 'analytics'
  | 'assistant'
  | 'control'
  | 'settings';

export type LeadStage =
  | 'discovered'
  | 'researched'
  | 'outreach_ready'
  | 'contacted'
  | 'replied'
  | 'qualified'
  | 'won'
  | 'archived';

export type LeadSource = 'gemini_search' | 'manual' | 'sample_demo';

export type OpportunityLevel = 'high' | 'medium' | 'low';

export interface LeadResearch {
  summary: string;
  digitalGaps: string[];
  recommendations: string[];
  proposedOffer: string;
  estimatedValueUsd: number;
  analyzedAt: string;
}

export interface WebsiteAuditResult {
  url: string;
  auditedAt: string;
  reachable: boolean;
  https: boolean;
  statusCode?: number;
  responseTimeMs?: number;
  performanceScore: number;
  seoScore: number;
  mobileFriendly: boolean;
  title?: string;
  metaDescription?: string;
  issues: string[];
  recommendations: string[];
  uxCritique?: string;
  source: 'pagespeed' | 'server_probe';
}

export interface Lead {
  id: string;
  name: string;
  category: string;
  city: string;
  country: string;
  website?: string;
  socialUrl?: string;
  phone?: string;
  email?: string;
  source: LeadSource;
  sourceUrls?: string[];
  isExample: boolean;
  stage: LeadStage;
  score: number;
  opportunityLevel: OpportunityLevel;
  campaignId?: string;
  notes?: string;
  research?: LeadResearch;
  audit?: WebsiteAuditResult;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  industry: string;
  location: string;
  targetCount: number;
  status: 'active' | 'paused' | 'completed';
  discoveredCount: number;
  qualifiedCount: number;
  wonCount: number;
  lastRunAt?: string;
  createdAt: string;
}

export type OutreachChannel = 'whatsapp' | 'email' | 'social';
export type OutreachTone = 'professional' | 'friendly' | 'direct';
export type OutreachStatus = 'pending_approval' | 'approved' | 'sent' | 'rejected';

export interface OutreachMessage {
  id: string;
  leadId: string;
  leadName: string;
  channel: OutreachChannel;
  tone: OutreachTone;
  subject?: string;
  body: string;
  status: OutreachStatus;
  createdAt: string;
  approvedAt?: string;
  sentAt?: string;
  notes?: string;
}

export type ReplyClassification =
  | 'hot_interested'
  | 'asking_price'
  | 'needs_later'
  | 'not_interested';

export interface FollowUpItem {
  id: string;
  leadId: string;
  leadName: string;
  dueAt: string;
  status: 'pending' | 'replied' | 'completed';
  channel: OutreachChannel;
  clientReply?: string;
  aiClassification?: ReplyClassification;
  aiSummary?: string;
  suggestedNextReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestone {
  id: string;
  phase: string;
  title: string;
  description: string;
  status: 'completed' | 'in_progress' | 'planned';
  progress: number;
}

export interface SystemTestResult {
  id: string;
  name: string;
  endpoint: string;
  status: 'passed' | 'failed' | 'untested';
  latencyMs?: number;
  message?: string;
  checkedAt?: string;
}

export interface MersadSettings {
  agencyName: string;
  senderName: string;
  senderRole: string;
  portfolioUrl: string;
  defaultTone: OutreachTone;
  autoDraftOutreach: boolean;
  autoQualifyReplies: boolean;
  theme: 'dark' | 'light';
  webhookOutreachUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface OwnerUser {
  name: string;
  email: string;
}

export interface AuthStatus {
  needsSetup: boolean;
  envPasscodeActive: boolean;
  ownerEmailHint?: string;
}

export interface OwnerAuthRecord {
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface SystemState {
  leads: Lead[];
  campaigns: Campaign[];
  outreach: OutreachMessage[];
  followUps: FollowUpItem[];
  milestones: ProjectMilestone[];
  tests: SystemTestResult[];
  settings: MersadSettings;
  chatHistory: ChatMessage[];
  ownerAuth?: OwnerAuthRecord;
}
