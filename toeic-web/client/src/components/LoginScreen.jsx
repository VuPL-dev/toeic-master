import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Check, Loader2, Zap } from 'lucide-react';
import { api } from '../utils/api';
import { DreamyCard, MagneticButton } from './DreamyEffects';

export default function LoginScreen({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('hocvien@toeicmaster.vn');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'loading' | 'success' | 'shrinking'
  const [error, setError] = useState('');

  const [rampTilted, setRampTilted] = useState(false);
  const [slidingDots, setSlidingDots] = useState([]);
  const [convergingDots, setConvergingDots] = useState([]);
  const [showCenterCheck, setShowCenterCheck] = useState(false);

  const triggerWrongAnim = (errMsg) => {
    const count = Math.min(16, Math.max(6, password.length || 8));
    const dots = Array.from({ length: count }, (_, i) => ({
      id: `${Date.now()}-${i}`,
      startX: 16 + i * 9,
      delay: i * 0.028,
    }));

    setRampTilted(true);
    setSlidingDots(dots);
    setPassword('');
    setError(errMsg);
    setPhase('idle');

    setTimeout(() => setRampTilted(false), 950);
    setTimeout(() => setSlidingDots([]), 1200);
  };

  const triggerSuccessAnim = (loggedUser) => {
    const count = Math.min(18, Math.max(8, password.length || 10));
    const dots = Array.from({ length: count }, (_, i) => ({
      id: `${Date.now()}-${i}`,
      startX: 16 + i * 9,
      delay: i * 0.02,
    }));

    setPhase('success');
    setPassword('');
    setConvergingDots(dots);

    setTimeout(() => {
      setShowCenterCheck(true);
      setConvergingDots([]);
    }, 750);

    // Shrink the entire login card down into the center logo
    setTimeout(() => {
      setPhase('shrinking');
    }, 1450);

    setTimeout(() => {
      onLoginSuccess(loggedUser);
    }, 2200);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (phase !== 'idle') return;
    setError('');

    if (password.length < 4) {
      triggerWrongAnim('Mật khẩu cần ít nhất 4 ký tự.');
      return;
    }

    setPhase('loading');
    try {
      const res = await api.login(email, password, isRegister ? name : undefined);
      triggerSuccessAnim(res.user);
    } catch (err) {
      triggerWrongAnim(err.message || 'Sai mật khẩu, vui lòng thử lại!');
    }
  };

  const linePath = rampTilted ? 'M 0 2 L 340 24' : 'M 0 2 L 340 2';
  const lineColor = rampTilted
    ? '#F472B6'
    : phase === 'success' || password.length >= 6
      ? '#34D399'
      : 'rgba(167,139,250,0.35)';

  return (
    <div
      className="min-h-screen w-full text-slate-100 flex items-center justify-center p-4 relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #091924 0%, #0E3A47 50%, #0B0E17 100%)',
      }}
    >
      {/* Ambient Glow Orbs matching Homepage (blur-[120px], opacity 20-25%) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-20 w-[460px] h-[460px] rounded-full bg-[#34D399] opacity-25 blur-[120px]" />
        <div className="absolute top-1/3 right-[-8%] w-[480px] h-[480px] rounded-full bg-[#A78BFA] opacity-25 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 w-[480px] h-[400px] rounded-full bg-[#F472B6] opacity-20 blur-[120px]" />
      </div>

      {/* Center Logo that emerges as the Login card shrinks down into it */}
      <AnimatePresence>
        {phase === 'shrinking' && (
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1.5, opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-2.5 pointer-events-none"
          >
            <div className="w-12 h-12 rounded-full bg-[#07131B]/85 shadow-[0_0_32px_rgba(52,211,153,0.45)] border border-white/20 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#34D399] via-[#22b8cf] to-[#A78BFA] text-white flex items-center justify-center">
                <Zap className="w-4 h-4 fill-white" />
              </div>
            </div>
            <span className="font-extrabold text-sm tracking-tight text-white">TOEIC MASTER</span>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={
          phase === 'shrinking'
            ? { opacity: 0, y: 0, scale: 0.12, borderRadius: '999px' }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={
          phase === 'shrinking'
            ? { duration: 0.7, ease: [0.4, 0, 0.2, 1] }
            : { type: 'spring', stiffness: 260, damping: 24 }
        }
        className="w-full max-w-[426px] relative z-10 rounded-[32px] border border-white/15 bg-white/[0.04] backdrop-blur-2xl p-2 shadow-2xl overflow-hidden"
      >
        <DreamyCard dark className="rounded-[26px] p-7">
          {/* Header */}
          <div className="flex items-center gap-3.5 mb-6">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#34D399] via-[#22b8cf] to-[#A78BFA] text-white flex items-center justify-center shadow-[0_6px_24px_rgba(52,211,153,0.4)]">
              <Zap className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">
                {isRegister ? 'Tham gia TOEIC Master' : 'Đăng nhập TOEIC Master'}
              </h1>
              <p className="text-xs text-slate-300/80">2.500 từ vựng • Ngữ pháp • Layered Glass</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <AnimatePresence initial={false}>
              {isRegister && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Tên hiển thị
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ví dụ: Minh Anh"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#A78BFA] transition"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#A78BFA] transition"
              />
            </div>

            {/* Password Field */}
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Mật khẩu</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={phase === 'success' || slidingDots.length > 0 ? '' : '••••••••••••'}
                  className={`w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white/5 border border-b-0 text-sm placeholder-slate-500 focus:outline-none transition ${
                    phase === 'success' || slidingDots.length > 0
                      ? 'pw-hidden border-white/10'
                      : 'text-white border-white/10 focus:border-[#A78BFA]'
                  }`}
                />

                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition cursor-pointer p-1 z-20"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>

                {/* WRONG PASSWORD: White/pink dots slide down tilted ramp */}
                <div className="pointer-events-none absolute inset-0 overflow-visible z-30">
                  {slidingDots.map((d) => (
                    <motion.span
                      key={d.id}
                      initial={{ x: d.startX, y: 18, opacity: 1, scale: 1 }}
                      animate={{
                        x: [d.startX, 325, 345],
                        y: [18, 48, 66],
                        opacity: [1, 1, 0],
                        scale: [1, 1, 0.5],
                      }}
                      transition={{ duration: 0.78, delay: d.delay, ease: 'easeIn' }}
                      className="absolute w-1.5 h-1.5 rounded-full bg-[#F472B6] shadow-[0_0_8px_rgba(244,114,182,0.9)]"
                    />
                  ))}
                </div>

                {/* SUCCESS: Dots converge inward to CENTER & turn #34D399 */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
                  {convergingDots.map((d) => (
                    <motion.span
                      key={d.id}
                      initial={{ x: d.startX, y: 18, opacity: 1, scale: 1, backgroundColor: '#A78BFA' }}
                      animate={{
                        x: 165,
                        y: 18,
                        opacity: [1, 1, 0],
                        scale: [1, 1.3, 0.4],
                        backgroundColor: '#34D399',
                      }}
                      transition={{ duration: 0.72, delay: d.delay, ease: 'easeInOut' }}
                      className="absolute w-1.5 h-1.5 rounded-full shadow-[0_0_10px_rgba(52,211,153,0.9)]"
                    />
                  ))}
                </div>

                {/* SUCCESS CENTER CHECKMARK */}
                <AnimatePresence>
                  {showCenterCheck && (
                    <motion.div
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: [0, 1.25, 1], opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-30"
                    >
                      <div className="relative flex items-center justify-center">
                        <span className="absolute w-10 h-10 rounded-full bg-[#34D399]/30 blur-md" />
                        <span className="w-7 h-7 rounded-full bg-[#34D399] text-[#0B0E17] flex items-center justify-center shadow-[0_0_20px_rgba(52,211,153,0.9)]">
                          <Check className="w-4 h-4 stroke-[3]" />
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="relative h-6 w-full overflow-visible pointer-events-none -mt-1">
                <svg viewBox="0 0 340 28" className="w-full h-7 overflow-visible">
                  <motion.path
                    d={linePath}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth="2"
                    strokeLinecap="round"
                    animate={{ d: linePath, stroke: lineColor }}
                    transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                  />
                </svg>
              </div>

              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-[11px] text-[#F472B6] -mt-2 mb-1"
                >
                  {error}
                </motion.p>
              )}
            </div>

            {/* Magnetic Glow CTA Button matching Homepage */}
            <MagneticButton
              type="submit"
              disabled={phase !== 'idle'}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#34D399] via-[#22b8cf] to-[#A78BFA] text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <AnimatePresence mode="wait">
                {phase === 'idle' && (
                  <motion.span
                    key="idle"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                  >
                    {isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}
                  </motion.span>
                )}
                {phase === 'loading' && (
                  <motion.span
                    key="loading"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="flex items-center gap-2"
                  >
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang đăng nhập...
                  </motion.span>
                )}
                {phase === 'success' && (
                  <motion.span
                    key="success"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-2"
                  >
                    Đăng nhập thành công
                  </motion.span>
                )}
              </AnimatePresence>
            </MagneticButton>
          </form>

          <div className="mt-5 text-center text-xs text-slate-400">
            {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError('');
              }}
              className="font-bold text-[#A78BFA] hover:text-[#F472B6] transition cursor-pointer"
            >
              {isRegister ? 'Đăng nhập' : 'Đăng ký'}
            </button>
          </div>
        </DreamyCard>
      </motion.div>
    </div>
  );
}
