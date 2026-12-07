import { useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, Mail, User, ArrowLeft, Shield } from 'lucide-react';
import type { AuthStatus, OwnerUser, SystemState } from '../types/mersad';
import { api } from '../lib/api';

const LOGIN_ARTWORK = `${import.meta.env.BASE_URL}src/assets/images/login_mersad_showcase_1796613737165.jpg`;

interface LoginScreenProps {
  authStatus: AuthStatus;
  onAuthenticated: (token: string, user: OwnerUser, state: SystemState) => void;
}

export function LoginScreen({ authStatus, onAuthenticated }: LoginScreenProps) {
  const isSetup = authStatus.needsSetup;
  const [name, setName] = useState('');
  const [email, setEmail] = useState(authStatus.ownerEmailHint || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isSetup) {
      if (!name.trim()) {
        setError('يرجى إدخال اسمك للعرض داخل المنصة.');
        return;
      }
      if (!email.trim() || !email.includes('@')) {
        setError('يرجى إدخال بريد إلكتروني صحيح.');
        return;
      }
      if (password.length < 8) {
        setError('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
        return;
      }
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.setupOwner({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        onAuthenticated(res.token, res.user, res.state);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر إنشاء حساب المالك.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('يرجى إدخال كلمة المرور.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.loginOwner({ email: email.trim(), password });
      onAuthenticated(res.token, res.user, res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل تسجيل الدخول.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#060608] text-white grid grid-cols-1 lg:grid-cols-2">
      {/* Form Half (Right in RTL) */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 bg-[#060608] bg-arch-grid">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center gap-3"
        >
          <svg
            viewBox="0 0 32 32"
            className="w-8 h-8 text-red-600 shrink-0"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="28" height="28" rx="6" stroke="currentColor" strokeWidth="2" />
            <circle cx="16" cy="16" r="5" stroke="white" strokeWidth="2" />
            <path
              d="M16 5V9M16 23V27M5 16H9M23 16H27"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-xl font-extrabold tracking-tight text-white">
            MERSAD · مِرْصَاد
          </span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="my-auto py-8 max-w-md w-full mx-auto space-y-7"
        >
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-red-500">
              {isSetup ? 'التشغيل الأول · إعداد حسابك الخاص' : 'بوابة المالك · دخول آمن ومستقل'}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight">
              {isSetup ? 'أنشئ دخولك الخاص للمنصة' : 'مرحبًا بك في مرصاد'}
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {isSetup
                ? 'هذا الحساب خاص بك وحدك لإدارة عملائك وحملاتك داخل مرصاد، ومفصول تمامًا عن حساب المتصفح.'
                : 'سجّل دخولك للوصول إلى محرك الاكتشاف، قمع التأهيل، وفحص المواقع.'}
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="p-3.5 rounded-xl bg-red-950/70 border border-red-800/80 text-sm text-red-200"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSetup && (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  الاسم الكامل أو اسم الوكالة
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: محمد هريدي"
                    className="w-full pr-10 pl-4 py-3 rounded-xl bg-[#131317] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-red-600 transition-shadow"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                البريد الإلكتروني للدخول
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  dir="ltr"
                  required={!authStatus.envPasscodeActive}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@yourdomain.com"
                  className="w-full pr-10 pl-4 py-3 rounded-xl bg-[#131317] border border-zinc-800 text-sm font-mono-num text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-red-600 text-left transition-shadow"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                كلمة المرور
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSetup ? '8 أحرف على الأقل' : '••••••••'}
                  className="w-full pr-10 pl-11 py-3 rounded-xl bg-[#131317] border border-zinc-800 text-sm font-mono-num text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-red-600 text-left transition-shadow"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isSetup && (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  تأكيد كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="أعد كتابة كلمة المرور"
                    className="w-full pr-10 pl-4 py-3 rounded-xl bg-[#131317] border border-zinc-800 text-sm font-mono-num text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-red-600 text-left transition-shadow"
                  />
                </div>
              </div>
            )}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors mt-2 cursor-pointer"
            >
              <span>
                {submitting
                  ? 'جاري التحقق...'
                  : isSetup
                    ? 'تفعيل الحساب والدخول للمنصة'
                    : 'دخول إلى مساحة العمل'}
              </span>
              <ArrowLeft className="w-4 h-4" />
            </motion.button>
          </form>

          <div className="pt-4 border-t border-zinc-900 flex items-center gap-2 text-xs text-zinc-500">
            <Shield className="w-4 h-4 text-red-500 shrink-0" />
            <span>
              دخول خاص ومشفّر على الخادم — مستقل تمامًا عن أي حساب آخر.
            </span>
          </div>
        </motion.div>

        <div className="text-xs text-zinc-600">
          MERSAD Platform · نظام ذكي لاكتشاف وتحويل العملاء
        </div>
      </div>

      {/* Visual Showcase Half (Left in RTL) */}
      <div className="hidden lg:block relative min-h-screen overflow-hidden bg-[#111114] border-r border-zinc-800/80">
        {!imgFailed ? (
          <motion.img
            initial={{ scale: 1.04, opacity: 0.75 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            src={LOGIN_ARTWORK}
            alt="شبكة رادار مرصاد لاكتشاف الفرص"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#09090B] via-[#18181C] to-red-950/30" />
        )}

        <div className="relative z-10 h-full bg-gradient-to-t from-black/95 via-black/40 to-black/25 flex flex-col justify-end p-12 xl:p-16">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-lg space-y-5"
          >
            <div className="text-xs font-semibold text-red-500">
              Discover · Analyze · Score · Convert
            </div>
            <h2 className="text-3xl xl:text-4xl font-extrabold text-white leading-snug">
              من البحث العشوائي إلى عميل جاهز للتعاقد
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              اكتشف الأنشطة التجارية التي تفتقر لموقع احترافي، افحص أداءها الفعلي، وجهّز رسائل التواصل المخصصة تحت إشرافك الكامل.
            </p>

            <div className="grid grid-cols-4 gap-4 pt-5 border-t border-white/15 text-xs">
              <div>
                <div className="font-mono-num text-red-500 font-bold">01</div>
                <div className="text-white font-semibold mt-0.5">اكتشاف</div>
              </div>
              <div>
                <div className="font-mono-num text-red-500 font-bold">02</div>
                <div className="text-white font-semibold mt-0.5">تحليل</div>
              </div>
              <div>
                <div className="font-mono-num text-red-500 font-bold">03</div>
                <div className="text-white font-semibold mt-0.5">تقييم</div>
              </div>
              <div>
                <div className="font-mono-num text-red-500 font-bold">04</div>
                <div className="text-white font-semibold mt-0.5">تواصل</div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
