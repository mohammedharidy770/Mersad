import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  LayoutDashboard,
  Compass,
  Users,
  Target,
  BrainCircuit,
  Gauge,
  Send,
  ShieldCheck,
  CalendarClock,
  BarChart3,
  Bot,
  SlidersHorizontal,
  TerminalSquare,
  Menu,
  X,
  Search,
  Plus,
  Sun,
  Moon,
  LogOut,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import type { AuthStatus, Lead, NavSection, OwnerUser, SystemState } from './types/mersad';
import { api, setAuthToken, setUnauthorizedHandler } from './lib/api';
import { LoginScreen } from './components/LoginScreen';
import { DashboardView } from './components/DashboardView';
import { DiscoveryView } from './components/DiscoveryView';
import { LeadsCrmView } from './components/LeadsCrmView';
import { CampaignsView } from './components/CampaignsView';
import { AiResearchView, WebsiteAuditorView } from './components/ResearchAuditorView';
import {
  ApprovalCenterView,
  FollowUpManagerView,
  OutreachView,
} from './components/OutreachWorkflowView';
import {
  AnalyticsView,
  ControlCenterView,
  MersadAiView,
  SettingsView,
} from './components/IntelligenceViews';
import { LeadDrawer } from './components/LeadDrawer';

interface NavItem {
  id: NavSection;
  label: string;
  group: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'لوحة التحكم', group: 'القيادة والاكتشاف', icon: LayoutDashboard },
  { id: 'discovery', label: 'مركز الاكتشاف', group: 'القيادة والاكتشاف', icon: Compass },
  { id: 'campaigns', label: 'حملات البحث', group: 'القيادة والاكتشاف', icon: Target },
  { id: 'leads', label: 'إدارة العملاء CRM', group: 'التحليل والتقييم', icon: Users },
  { id: 'research', label: 'التحليل الذكي', group: 'التحليل والتقييم', icon: BrainCircuit },
  { id: 'auditor', label: 'فاحص المواقع', group: 'التحليل والتقييم', icon: Gauge },
  { id: 'outreach', label: 'إنشاء الرسائل', group: 'التواصل والتحويل', icon: Send },
  { id: 'approvals', label: 'مركز الموافقة', group: 'التواصل والتحويل', icon: ShieldCheck },
  { id: 'followups', label: 'إدارة المتابعات', group: 'التواصل والتحويل', icon: CalendarClock },
  { id: 'analytics', label: 'التحليلات والأداء', group: 'الإدارة والتحكم', icon: BarChart3 },
  { id: 'assistant', label: 'تحليل البيانات الذكي', group: 'الإدارة والتحكم', icon: Bot },
  { id: 'control', label: 'مركز التحكم والاختبار', group: 'الإدارة والتحكم', icon: TerminalSquare },
  { id: 'settings', label: 'الإعدادات والحساب', group: 'الإدارة والتحكم', icon: SlidersHorizontal },
];

const OPERATOR_AVATAR = `${import.meta.env.BASE_URL}src/assets/images/avatar_mersad_operator_1796613048250.jpg`;

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [owner, setOwner] = useState<OwnerUser | null>(null);
  const [authToken, setAuthTokenState] = useState<string | null>(null);
  const [state, setState] = useState<SystemState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setAuthTokenState(null);
      setOwner(null);
      setState(null);
      api.getAuthStatus().then(setAuthStatus).catch(() => {});
    });

    api
      .getAuthStatus()
      .then((status) => {
        setAuthStatus(status);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const theme = state?.settings.theme ?? 'dark';
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state?.settings.theme]);

  function notify(msg: string, isError = false) {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  }

  function handleAuthenticated(token: string, user: OwnerUser, initialState: SystemState) {
    setAuthToken(token);
    setAuthTokenState(token);
    setOwner(user);
    setState(initialState);
    setAuthStatus({ needsSetup: false, envPasscodeActive: false, ownerEmailHint: user.email });
  }

  async function handleLogout() {
    try {
      await api.logoutOwner();
    } catch {
      // ignore network error during logout
    }
    setAuthToken(null);
    setAuthTokenState(null);
    setOwner(null);
    setState(null);
    setSelectedLeadId(null);
    api.getAuthStatus().then(setAuthStatus).catch(() => {});
  }

  async function toggleThemeQuick() {
    if (!state) return;
    const nextTheme = state.settings.theme === 'dark' ? 'light' : 'dark';
    try {
      const res = await api.updateSettings({ theme: nextTheme });
      setState(res.state);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تغيير المظهر', true);
    }
  }

  async function handleConfirmResetAll() {
    setResetting(true);
    try {
      const res = await api.resetAllData();
      setState(res.state);
      setSelectedLeadId(null);
      setGlobalSearch('');
      setResetModalOpen(false);
      notify('تم تصفير جميع بيانات العملاء والحملات والرسائل بنجاح — المنصة الآن عند الصفر.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تصفير البيانات', true);
    } finally {
      setResetting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#060608] text-white">
        <div className="text-center space-y-2">
          <div className="text-2xl font-extrabold tracking-tight">MERSAD · مِرْصَاد</div>
          <div className="text-sm text-zinc-400">جاري تجهيز بوابة الدخول...</div>
        </div>
      </div>
    );
  }

  if (loadError || !authStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#060608] p-6">
        <div className="max-w-md w-full p-6 rounded-xl bg-[#0D0D11] border border-white/[0.08] text-center space-y-3">
          <h1 className="text-lg font-bold text-red-500">تعذر تشغيل المنصة</h1>
          <p className="text-sm text-zinc-300">{loadError}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-bold cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  if (!authToken || !owner || !state) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginScreen authStatus={authStatus} onAuthenticated={handleAuthenticated} />
      </MotionConfig>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];
  const selectedLead: Lead | null =
    state.leads.find((l) => l.id === selectedLeadId) ?? null;
  const pendingApprovalCount =
    state.outreach.filter((o) => o.status === 'pending_approval').length;

  const groups = Array.from(new Set(NAV_ITEMS.map((item) => item.group)));

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white dark:bg-[#09090C] border-l border-zinc-200/90 dark:border-white/[0.07]">
      {/* Brand Wordmark */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-zinc-200/90 dark:border-white/[0.07] shrink-0">
        <button
          onClick={() => {
            setActiveSection('dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-right whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-red-600/10 border border-red-600/25 flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 32 32"
              className="w-5 h-5 text-red-600 dark:text-red-500"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="16" cy="16" r="10" stroke="currentColor" strokeWidth="2" />
              <circle cx="16" cy="16" r="3.5" fill="currentColor" />
              <path
                d="M16 3V7M16 25V29M3 16H7M25 16H29"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
            MERSAD · مِرْصَاد
          </span>
        </button>

        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Linear-style Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group} className="space-y-0.5">
            <div className="px-3 pb-1.5 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
              {group}
            </div>
            {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`relative w-full px-3 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-zinc-950/[0.06] dark:bg-white/[0.07] text-zinc-950 dark:text-white font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-white/[0.035] font-medium'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeNavRail"
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-red-600"
                    />
                  )}
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive ? 'text-red-600 dark:text-red-500' : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {item.id === 'approvals' && pendingApprovalCount > 0 && (
                    <span className="text-xs font-mono-num font-bold text-red-600 dark:text-red-500">
                      {pendingApprovalCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Owner Profile, Theme & Sign Out */}
      <div className="p-3.5 border-t border-zinc-200/90 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {avatarError ? (
            <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
              م
            </div>
          ) : (
            <img
              src={OPERATOR_AVATAR}
              alt={owner.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-8 h-8 rounded-full object-cover border border-zinc-200 dark:border-white/[0.12] shrink-0"
            />
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-zinc-950 dark:text-white truncate">
              {owner.name}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate font-mono-num" dir="ltr">
              {owner.email}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={toggleThemeQuick}
            title={state.settings.theme === 'dark' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
            className="p-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            {state.settings.theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            onClick={handleLogout}
            title="تسجيل الخروج"
            aria-label="تسجيل الخروج"
            className="p-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] text-red-600 dark:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex bg-[#F7F7F9] dark:bg-[#060608] text-zinc-950 dark:text-white">
        <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 lg:hidden flex"
            >
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="w-72 max-w-[85vw] h-full"
              >
                {sidebarContent}
              </motion.div>
              <div
                className="flex-1 bg-black/75 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Strict 3-Zone Command Top Bar */}
          <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-zinc-200/90 dark:border-white/[0.07] bg-white/85 dark:bg-[#09090C]/85 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="فتح القائمة"
                className="lg:hidden p-2 rounded-lg border border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-base lg:text-lg font-extrabold text-zinc-950 dark:text-white whitespace-nowrap truncate">
                {activeNav.label}
              </h1>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setActiveSection('leads');
              }}
              className="hidden md:flex items-center flex-1 max-w-md relative"
            >
              <Search className="w-4 h-4 text-zinc-400 absolute right-3.5" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="بحث فوري في العملاء المحتملين..."
                className="w-full pr-10 pl-3 py-1.5 rounded-lg bg-zinc-100/80 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600 transition-shadow"
              />
            </form>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveSection('discovery')}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>اكتشاف عملاء</span>
            </motion.button>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeSection === 'dashboard' && (
                  <DashboardView
                    state={state}
                    onNavigate={setActiveSection}
                    onSelectLead={(lead) => setSelectedLeadId(lead.id)}
                    onStateChange={setState}
                    onNotify={notify}
                    onRequestResetAll={() => setResetModalOpen(true)}
                  />
                )}

                {activeSection === 'discovery' && (
                  <DiscoveryView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'leads' && (
                  <LeadsCrmView
                    state={state}
                    initialQuery={globalSearch}
                    onSelectLead={(lead) => setSelectedLeadId(lead.id)}
                    onStateChange={setState}
                    onNotify={notify}
                    onRequestResetAll={() => setResetModalOpen(true)}
                  />
                )}

                {activeSection === 'campaigns' && (
                  <CampaignsView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'research' && (
                  <AiResearchView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'auditor' && (
                  <WebsiteAuditorView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'outreach' && (
                  <OutreachView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'approvals' && (
                  <ApprovalCenterView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'followups' && (
                  <FollowUpManagerView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'analytics' && <AnalyticsView state={state} />}

                {activeSection === 'assistant' && (
                  <MersadAiView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'control' && (
                  <ControlCenterView state={state} onStateChange={setState} onNotify={notify} />
                )}

                {activeSection === 'settings' && (
                  <SettingsView
                    state={state}
                    onStateChange={setState}
                    onNotify={notify}
                    onRequestResetAll={() => setResetModalOpen(true)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <LeadDrawer
          lead={selectedLead}
          onClose={() => setSelectedLeadId(null)}
          onStateChange={setState}
          onNotify={notify}
          onNavigateToApprovals={() => setActiveSection('approvals')}
        />

        {/* In-App Confirmation Modal for Resetting All Data to Zero */}
        <AnimatePresence>
          {resetModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
              onClick={() => !resetting && setResetModalOpen(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md p-6 rounded-xl bg-white dark:bg-[#0D0D11] border border-zinc-200 dark:border-white/[0.1] shadow-2xl space-y-5"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-600/10 border border-red-600/25 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-500" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                      تصفير جميع البيانات والبدء من الصفر
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      سيتم حذف جميع العملاء ({state.leads.length})، الحملات ({state.campaigns.length})، الرسائل ({state.outreach.length})، وسجلات المتابعة ({state.followUps.length}) بالكامل وإرجاع جميع العدادات إلى الصفر.
                    </p>
                  </div>
                </div>

                <div className="text-xs text-zinc-500 dark:text-zinc-400 py-2.5 px-3 rounded-lg bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/[0.07]">
                  حساب الدخول الخاص بك وإعدادات الهوية والمظهر لن تتأثر بهذه العملية.
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={() => setResetModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={handleConfirmResetAll}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{resetting ? 'جاري التصفير...' : 'تأكيد التصفير إلى الصفر'}</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              className={`fixed bottom-5 left-5 z-50 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold max-w-sm ${
                toast.isError
                  ? 'bg-red-950 text-red-100 border-red-800'
                  : 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-zinc-800 dark:border-zinc-200'
              }`}
            >
              {toast.msg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
