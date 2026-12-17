import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  BookOpen,
  Calendar,
  Sparkles,
  GraduationCap,
  Search,
  Database,
  Menu,
  X,
  Zap,
  LogOut,
  Mic,
} from 'lucide-react';
import { api } from './utils/api';
import LoginScreen from './components/LoginScreen';
import LogoFlyOverlay from './components/LogoFlyOverlay';
import DashboardHome from './components/DashboardHome';
import VocabularyView from './components/VocabularyView';
import ScheduleView from './components/ScheduleView';
import PracticeView from './components/PracticeView';
import GrammarView from './components/GrammarView';
import SpeakingView from './components/SpeakingView';
import WordDetailModal from './components/WordDetailModal';
import { MagneticButton } from './components/DreamyEffects';

const NAV_ITEMS = [
  { id: 'home', label: 'Trang chủ', icon: LayoutDashboard },
  { id: 'vocabulary', label: 'Từ vựng (2.500)', icon: BookOpen },
  { id: 'schedule', label: 'Lộ trình 250 ngày', icon: Calendar },
  { id: 'practice', label: 'Luyện thi & Quiz', icon: Sparkles },
  { id: 'speaking', label: 'Luyện nói (Speaking)', icon: Mic },
  { id: 'grammar', label: 'Ngữ pháp & Công thức', icon: GraduationCap },
];

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('toeic_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [showFlyAnim, setShowFlyAnim] = useState(false);

  const [activeTab, setActiveTab] = useState('home');
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [dashboard, setDashboard] = useState(null);
  const [todayWords, setTodayWords] = useState([]);
  const [activeWord, setActiveWord] = useState(null);
  const [lastWordUpdate, setLastWordUpdate] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState({ term: '', ts: 0 });
  const [quizConfig, setQuizConfig] = useState(null);

  const currentDay = Math.min(250, Math.floor((dashboard?.stats?.mastered_count || 0) / 10) + 1);

  const loadDashboard = useCallback(() => {
    api.getDashboard().then(setDashboard).catch(console.error);
  }, []);

  useEffect(() => {
    if (!user) return;
    loadDashboard();
  }, [user, loadDashboard]);

  useEffect(() => {
    if (!user) return;
    api.getWords({ day: currentDay, perDay: 10, limit: 10 }).then((res) => {
      setTodayWords(res.items || []);
    });
  }, [user, currentDay]);

  const handleLoginSuccess = (loggedUser) => {
    localStorage.setItem('toeic_user', JSON.stringify(loggedUser));
    setUser(loggedUser);
    setShowFlyAnim(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('toeic_user');
    setUser(null);
    setDashboard(null);
    setTodayWords([]);
    setShowFlyAnim(false);
  };

  const handleUpdateProgress = async (wordId, payload) => {
    const updated = await api.updateProgress(wordId, payload);
    const patch = {
      status: updated.status,
      is_bookmarked: updated.is_bookmarked,
    };

    setTodayWords((prev) => prev.map((w) => (w.id === wordId ? { ...w, ...patch } : w)));
    setLastWordUpdate({ wordId, ...patch, ts: Date.now() });

    if (activeWord && activeWord.id === wordId) {
      setActiveWord((prev) => ({ ...prev, ...patch }));
    }

    loadDashboard();
  };

  const handleSelectTopicFromHome = (slug) => {
    setSelectedTopic(slug);
    setActiveTab('vocabulary');
  };

  const handleQuickSearchSubmit = (e) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;
    setSelectedTopic('all');
    setSubmittedSearch({ term: quickSearch.trim(), ts: Date.now() });
    setActiveTab('vocabulary');
  };

  if (!user) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div
      className="h-screen w-screen overflow-hidden text-slate-100 lg:p-4 flex relative"
      style={{
        background: 'linear-gradient(135deg, #091924 0%, #0E3A47 50%, #0B0E17 100%)',
      }}
    >
      {/* 1. Ambient Glow Orbs (blur-[120px], opacity 20-30%) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-20 w-[480px] h-[480px] rounded-full bg-[#34D399] opacity-25 blur-[120px]" />
        <div className="absolute top-1/3 right-[-8%] w-[520px] h-[520px] rounded-full bg-[#A78BFA] opacity-25 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 w-[520px] h-[440px] rounded-full bg-[#F472B6] opacity-20 blur-[120px]" />
      </div>

      {showFlyAnim && <LogoFlyOverlay onComplete={() => setShowFlyAnim(false)} />}

      {/* 2. Outer Shell: single large rounded glassmorphic frame */}
      <motion.div
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="flex-1 flex h-full w-full overflow-hidden bg-white/[0.04] backdrop-blur-2xl lg:rounded-3xl border border-white/15 shadow-2xl relative z-10"
      >
        {/* Sidebar: dark semi-transparent */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-60 h-full overflow-y-auto shrink-0 bg-[#07131B]/60 backdrop-blur-xl border-r border-white/10 text-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div>
            {/* Brand */}
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#A78BFA] via-[#F472B6] to-[#34D399] text-white flex items-center justify-center shadow-[0_4px_18px_rgba(167,139,250,0.45)]">
                  <Zap className="w-4 h-4 fill-white" />
                </div>
                <div>
                  <span className="font-extrabold text-sm tracking-tight text-white">TOEIC</span>
                  <span className="font-extrabold text-sm tracking-tight bg-gradient-to-r from-[#A78BFA] to-[#34D399] bg-clip-text text-transparent ml-1">
                    MASTER
                  </span>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Nav Links with Dreamy Gradient Active Pill */}
            <nav className="p-3 space-y-1">
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Bảng điều khiển
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      isActive ? 'text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#34D399]/85 via-[#22b8cf]/85 to-[#A78BFA]/85 shadow-[0_6px_22px_rgba(52,211,153,0.35)]"
                      />
                    )}
                    <Icon className="w-4 h-4 relative z-10" strokeWidth={2.3} />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom User & DB Status */}
          <div className="p-3.5 border-t border-white/10 space-y-2">
            <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Database className="w-3 h-3 text-[#34D399]" />
                  Cloud D1 Active
                </span>
                <span className="text-[#A78BFA] font-mono font-bold">2,500</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-[#A78BFA] via-[#F472B6] to-[#34D399]" />
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-[#F472B6] hover:bg-white/5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất ({user.name})
            </button>
          </div>
        </aside>

        {/* Main Area (Independent scroll) */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto">
          {/* Top Bar */}
          <header className="h-16 px-4 lg:px-7 border-b border-white/10 bg-[#0B0E17]/40 backdrop-blur-xl sticky top-0 z-30 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white/10 border border-white/15 text-white"
              >
                <Menu className="w-5 h-5" />
              </button>
              <form onSubmit={handleQuickSearchSubmit} className="relative hidden sm:block w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Tìm kiếm từ vựng, chủ đề, ngữ pháp..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#A78BFA] transition"
                />
              </form>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-slate-200">
                <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#A78BFA] to-[#F472B6] text-white text-[10px] font-bold flex items-center justify-center uppercase">
                  {user.name?.[0] || 'H'}
                </span>
                <span>{user.name}</span>
              </div>

              <MagneticButton
                onClick={() => setActiveTab('schedule')}
                className="px-4 py-2 rounded-full bg-gradient-to-r from-[#A78BFA] via-[#F472B6] to-[#34D399] text-white text-xs font-bold whitespace-nowrap"
              >
                + Học 10 từ hôm nay
              </MagneticButton>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                {activeTab === 'home' && (
                  <DashboardHome
                    user={user}
                    dashboard={dashboard}
                    todayWords={todayWords}
                    currentDay={currentDay}
                    onSelectTopic={handleSelectTopicFromHome}
                    onSelectWord={setActiveWord}
                    onNavigate={setActiveTab}
                    onUpdateProgress={handleUpdateProgress}
                  />
                )}

                {activeTab === 'vocabulary' && (
                  <VocabularyView
                    topics={dashboard?.topics || []}
                    selectedTopic={selectedTopic}
                    onTopicChange={setSelectedTopic}
                    onSelectWord={setActiveWord}
                    lastWordUpdate={lastWordUpdate}
                    onUpdateProgress={handleUpdateProgress}
                    externalSearch={submittedSearch}
                  />
                )}

                {activeTab === 'schedule' && (
                  <ScheduleView
                    onSelectWord={setActiveWord}
                    onUpdateProgress={handleUpdateProgress}
                    lastWordUpdate={lastWordUpdate}
                    onStartDailyExam={(d, p) => {
                      setQuizConfig({ mode: 'daily', day: d, perDay: p });
                      setActiveTab('practice');
                    }}
                  />
                )}

                {activeTab === 'practice' && (
                  <PracticeView
                    topics={dashboard?.topics || []}
                    onUpdateProgress={handleUpdateProgress}
                    initialQuizConfig={quizConfig}
                  />
                )}

                {activeTab === 'speaking' && <SpeakingView topics={dashboard?.topics || []} user={user} />}

                {activeTab === 'grammar' && <GrammarView />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </motion.div>

      <AnimatePresence>
        {activeWord && (
          <WordDetailModal
            word={activeWord}
            onClose={() => setActiveWord(null)}
            onUpdateProgress={handleUpdateProgress}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
