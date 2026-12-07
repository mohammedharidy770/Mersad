import dns from 'dns/promises';
import net from 'net';
import type { WebsiteAuditResult } from '../src/types/mersad.ts';

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === '::1' || norm === '::') return true;
    if (norm.startsWith('fc') || norm.startsWith('fd')) return true; // ULA
    if (norm.startsWith('fe80')) return true; // link-local
    if (norm.startsWith('::ffff:')) {
      const mapped = norm.replace('::ffff:', '');
      return isPrivateOrBlockedIp(mapped);
    }
    return false;
  }
  return true;
}

export async function validatePublicHttpUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('صيغة الرابط غير صالحة.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('يُسمح فقط بروابط HTTP أو HTTPS.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('الرابط يشير إلى نطاق داخلي غير مسموح بفحصه.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('عنوان IP خاص أو محلي غير مسموح بفحصه.');
    }
    return parsed;
  }

  const lookups = await dns.lookup(hostname, { all: true }).catch(() => []);
  if (lookups.length === 0) {
    throw new Error('تعذر الوصول إلى اسم النطاق (DNS lookup failed).');
  }
  for (const entry of lookups) {
    if (isPrivateOrBlockedIp(entry.address)) {
      throw new Error('النطاق يشير إلى عنوان داخلي محظور.');
    }
  }

  return parsed;
}

function extractTag(html: string, regex: RegExp): string | undefined {
  const match = html.match(regex);
  if (!match || !match[1]) return undefined;
  return match[1].replace(/\s+/g, ' ').trim().slice(0, 180);
}

export async function runWebsiteTechnicalAudit(rawUrl: string): Promise<WebsiteAuditResult> {
  const targetUrl = await validatePublicHttpUrl(rawUrl);
  const start = Date.now();
  let reachable = false;
  let statusCode: number | undefined;
  let responseTimeMs = 0;
  let html = '';
  const issues: string[] = [];
  const recommendations: string[] = [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(targetUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MERSAD-Auditor/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);
    responseTimeMs = Date.now() - start;
    statusCode = res.status;

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (loc) {
        const redirectTarget = new URL(loc, targetUrl);
        await validatePublicHttpUrl(redirectTarget.toString());
        const res2 = await fetch(redirectTarget.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(7000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; MERSAD-Auditor/1.0)',
            Accept: 'text/html,application/xhtml+xml',
          },
        });
        statusCode = res2.status;
        responseTimeMs = Date.now() - start;
        if (res2.ok) {
          reachable = true;
          html = (await res2.text()).slice(0, 200_000);
        }
      }
    } else if (res.ok) {
      reachable = true;
      html = (await res.text()).slice(0, 200_000);
    } else {
      issues.push(`الخادم أعاد رمز حالة HTTP ${res.status}.`);
    }
  } catch (err) {
    responseTimeMs = Date.now() - start;
    issues.push(
      err instanceof Error
        ? `تعذر تحميل الصفحة خلال المهلة المحددة (${err.message}).`
        : 'تعذر الوصول إلى الموقع.'
    );
  }

  const https = targetUrl.protocol === 'https:';
  if (!https) {
    issues.push('الموقع لا يفرض اتصال HTTPS مشفر (شهادة SSL غير مفعلة على الرابط).');
    recommendations.push('تفعيل شهادة SSL وتحويل جميع الزيارات إلى HTTPS لزيادة ثقة الزوار ومحركات البحث.');
  }

  const title = html ? extractTag(html, /<title[^>]*>([\s\S]*?)<\/title>/i) : undefined;
  const metaDescription = html
    ? extractTag(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["'][^>]*>/i) ||
      extractTag(html, /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["'][^>]*>/i)
    : undefined;
  const hasViewport = html ? /<meta[^>]+name=["']viewport["']/i.test(html) : false;
  const hasH1 = html ? /<h1[\s>]/i.test(html) : false;

  if (reachable) {
    if (!title) {
      issues.push('لا يوجد وسم عنوان <title> واضح في الصفحة الرئيسية.');
      recommendations.push('إضافة عنوان صفحة وصفي يحتوي على اسم النشاط والمدينة.');
    }
    if (!metaDescription) {
      issues.push('وصف الميتا (Meta Description) مفقود مما يضعف نسبة النقر في جوجل.');
      recommendations.push('كتابة وصف تسويقي موجز يظهر في نتائج بحث جوجل.');
    }
    if (!hasViewport) {
      issues.push('وسم التجاوب مع الجوال (Viewport Meta) غير موجود.');
      recommendations.push('إعادة تصميم الواجهة لتكون متجاوبة بالكامل مع شاشات الهواتف.');
    }
    if (!hasH1) {
      issues.push('لا يوجد عنوان رئيسي H1 مهيكل داخل الصفحة.');
    }
    if (responseTimeMs > 1800) {
      issues.push(`استجابة الخادم بطيئة نسبيًا (${responseTimeMs} مللي ثانية).`);
      recommendations.push('تحسين ضغط الصور وتفعيل التخزين المؤقت (Caching) لتقليل زمن التحميل.');
    }
  }

  let performanceScore = reachable
    ? Math.max(25, Math.min(96, Math.round(100 - responseTimeMs / 65 - (https ? 0 : 12))))
    : 0;
  let seoScore = reachable
    ? Math.max(
        20,
        (title ? 25 : 0) + (metaDescription ? 25 : 0) + (hasViewport ? 20 : 0) + (hasH1 ? 15 : 0) + (https ? 15 : 0)
      )
    : 0;
  let source: 'pagespeed' | 'server_probe' = 'server_probe';

  // Attempt live Google PageSpeed Insights v5 API (optional enrichment)
  try {
    const psiEndpoint = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(
      targetUrl.toString()
    )}&strategy=mobile&category=performance&category=seo`;
    const psiRes = await fetch(psiEndpoint, { signal: AbortSignal.timeout(9500) });
    if (psiRes.ok) {
      const psiData = (await psiRes.json()) as {
        lighthouseResult?: {
          categories?: {
            performance?: { score?: number };
            seo?: { score?: number };
          };
        };
      };
      const perf = psiData.lighthouseResult?.categories?.performance?.score;
      const seo = psiData.lighthouseResult?.categories?.seo?.score;
      if (typeof perf === 'number') {
        performanceScore = Math.round(perf * 100);
        source = 'pagespeed';
      }
      if (typeof seo === 'number') {
        seoScore = Math.round(seo * 100);
      }
    }
  } catch {
    // Gracefully keep deterministic server_probe scores when PageSpeed API rate-limits or times out
  }

  if (recommendations.length === 0 && reachable) {
    recommendations.push('إضافة أزرار دعوة لاتخاذ إجراء (CTA) واضحة مثل الحجز المباشر أو التواصل عبر الواتساب.');
  }

  return {
    url: targetUrl.toString(),
    auditedAt: new Date().toISOString(),
    reachable,
    https,
    statusCode,
    responseTimeMs,
    performanceScore,
    seoScore,
    mobileFriendly: hasViewport,
    title,
    metaDescription,
    issues,
    recommendations,
    source,
  };
}
