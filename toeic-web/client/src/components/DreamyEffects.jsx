import { useRef, useState } from 'react';

/**
 * DreamyCard: Mouse Spotlight (#34D399 / #A78BFA border glow) + subtle 3D Tilt (max 3.5deg)
 */
export function DreamyCard({
  children,
  className = '',
  tilt = false,
  dark = false,
  onClick,
  as: Component = 'div',
}) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0, active: false });
  const [tiltStyle, setTiltStyle] = useState({});

  const handleMouseMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setPos({ x, y, active: true });

    if (tilt) {
      const px = (x / rect.width - 0.5) * 2;
      const py = (y / rect.height - 0.5) * 2;
      setTiltStyle({
        transform: `perspective(1000px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(
          px * 3.5
        ).toFixed(2)}deg)`,
      });
    }
  };

  const handleMouseLeave = () => {
    setPos((p) => ({ ...p, active: false }));
    if (tilt) {
      setTiltStyle({
        transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg)',
      });
    }
  };

  const baseGlass = dark
    ? 'bg-[#0b1822]/75 backdrop-blur-2xl border border-white/15 shadow-[0_16px_48px_rgba(0,0,0,0.45)]'
    : 'bg-white/75 backdrop-blur-lg border border-white/60 shadow-[0_8px_32px_rgba(6,24,36,0.25)]';

  return (
    <Component
      ref={ref}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={tilt ? tiltStyle : undefined}
      className={`relative overflow-hidden transition-transform duration-200 ease-out ${baseGlass} ${className}`}
    >
      {/* Mouse Spotlight illuminating the border */}
      <div
        className="pointer-events-none absolute -inset-px rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(260px circle at ${pos.x}px ${pos.y}px, rgba(52,211,153,0.55), rgba(167,139,250,0.4) 45%, transparent 75%)`,
          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          maskComposite: 'exclude',
          WebkitMaskComposite: 'xor',
          padding: '1.5px',
        }}
      />
      {/* Subtle inner glass sheen */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(280px circle at ${pos.x}px ${pos.y}px, rgba(52,211,153,0.12), rgba(167,139,250,0.08) 50%, transparent 75%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </Component>
  );
}

/**
 * MagneticButton: Primary CTA with pastel gradient border glow + subtle hover lift
 */
export function MagneticButton({ children, className = '', onClick, type = 'button', disabled }) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`relative cursor-pointer transition-all duration-200 ease-out hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_20px_rgba(167,139,250,0.35),0_0_10px_rgba(52,211,153,0.25)] hover:shadow-[0_0_28px_rgba(244,114,182,0.55),0_0_14px_rgba(52,211,153,0.4)] ring-1 ring-white/30 ${className}`}
    >
      {children}
    </button>
  );
}
