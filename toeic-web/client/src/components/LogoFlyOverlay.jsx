import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap } from 'lucide-react';

export default function LogoFlyOverlay({ onComplete }) {
  const [stage, setStage] = useState('center');

  useEffect(() => {
    const t1 = setTimeout(() => setStage('fly'), 650);
    const t2 = setTimeout(() => setStage('fade'), 1650);
    const t3 = setTimeout(() => onComplete(), 2150);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: stage === 'fade' ? 0 : 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="fixed inset-0 z-50 pointer-events-none"
      style={{
        background: 'linear-gradient(135deg, #091924 0%, #0E3A47 50%, #0B0E17 100%)',
      }}
    >
      <motion.div
        initial={{
          top: '50%',
          left: '50%',
          x: '-50%',
          y: '-50%',
          scale: 1.5,
        }}
        animate={
          stage === 'center'
            ? { top: '50%', left: '50%', x: '-50%', y: '-50%', scale: 1.5 }
            : { top: '26px', left: '34px', x: '0%', y: '0%', scale: 0.85 }
        }
        transition={{
          type: 'spring',
          stiffness: 75,
          damping: 18,
          mass: 1,
        }}
        className="fixed flex items-center gap-2.5"
      >
        <div className="w-12 h-12 rounded-full bg-[#07131B]/85 shadow-[0_0_32px_rgba(52,211,153,0.45)] border border-white/20 flex items-center justify-center">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#34D399] via-[#22b8cf] to-[#A78BFA] text-white flex items-center justify-center">
            <Zap className="w-4 h-4 fill-white" />
          </div>
        </div>
        <motion.span
          animate={{ opacity: stage === 'center' ? 1 : 0 }}
          transition={{ duration: 0.25 }}
          className="font-extrabold text-sm tracking-tight text-white"
        >
          TOEIC MASTER
        </motion.span>
      </motion.div>
    </motion.div>
  );
}
