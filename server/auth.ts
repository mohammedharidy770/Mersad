import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AuthStatus, OwnerAuthRecord, OwnerUser, SystemState } from '../src/types/mersad.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const revokedTokenIds = new Set<string>();
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): { salt: string; passwordHash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, passwordHash: derived };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getAuthStatus(state: SystemState): AuthStatus {
  const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
  const envEmail = process.env.ADMIN_EMAIL?.trim() || '';
  if (envPass) {
    return {
      needsSetup: false,
      envPasscodeActive: true,
      ownerEmailHint: envEmail || state.ownerAuth?.email || undefined,
    };
  }
  return {
    needsSetup: !state.ownerAuth,
    envPasscodeActive: false,
    ownerEmailHint: state.ownerAuth?.email,
  };
}

export function verifyOwnerCredentials(
  state: SystemState,
  email: string,
  password: string
): OwnerUser | null {
  const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
  const cleanEmail = email.trim().toLowerCase();

  if (envPass) {
    if (envEmail && cleanEmail !== envEmail) {
      return null;
    }
    if (!safeEqualText(password, envPass)) {
      return null;
    }
    return {
      name: state.ownerAuth?.name || state.settings.senderName || 'مالك المنصة',
      email: envEmail || cleanEmail || state.ownerAuth?.email || 'owner@mersad.local',
    };
  }

  const record: OwnerAuthRecord | undefined = state.ownerAuth;
  if (!record) return null;
  if (cleanEmail !== record.email.toLowerCase()) return null;
  if (!verifyPassword(password, record.salt, record.passwordHash)) return null;

  return {
    name: record.name,
    email: record.email,
  };
}

interface TokenPayload {
  jti: string;
  name: string;
  email: string;
  exp: number;
}

export function issueBearerToken(user: OwnerUser): string {
  const payload: TokenPayload = {
    jti: crypto.randomBytes(12).toString('hex'),
    name: user.name,
    email: user.email,
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyBearerToken(token: string): OwnerUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return { name: payload.name, email: payload.email };
  } catch {
    return null;
  }
}

export function revokeBearerToken(token: string): void {
  const parts = token.split('.');
  if (parts.length !== 2) return;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as TokenPayload;
    if (payload.jti) revokedTokenIds.add(payload.jti);
  } catch {
    // ignore malformed token
  }
}

export function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < 15;
}

export function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

export function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}

export interface AuthenticatedRequest extends Request {
  owner?: OwnerUser;
  authToken?: string;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'يرجى تسجيل الدخول للوصول إلى مساحة العمل.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = verifyBearerToken(token);
  if (!user) {
    return res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى.' });
  }
  req.owner = user;
  req.authToken = token;
  return next();
}

export function sanitizeStateForClient(state: SystemState): Omit<SystemState, 'ownerAuth'> {
  const { ownerAuth: _omit, ...safe } = state;
  return safe;
}
