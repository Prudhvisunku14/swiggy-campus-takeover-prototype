import { useMemo, type ReactNode } from 'react';
import type { ArtKey } from '../domain/types';

// Original, hand-drawn SVG illustrations (no photos, no third-party artwork). Decorative only.

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BG: Record<ArtKey, [string, string]> = {
  biryani: ['#FFEACB', '#FFCF94'],
  momo: ['#FFE6DC', '#FFC9B2'],
  dosa: ['#FCEFC8', '#F6D88C'],
  thali: ['#FFE4CC', '#FFC9A3'],
};

function Biryani() {
  const grains = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 70 }, () => {
      const ang = r() * Math.PI * 2;
      const rad = Math.sqrt(r());
      return { x: 200 + Math.cos(ang) * rad * 84, y: 112 + Math.sin(ang) * rad * 34 - 6, rot: r() * 180, w: 5 + r() * 3, hue: r() };
    }).filter((g) => g.y < 134);
  }, []);
  return (
    <>
      <ellipse cx="200" cy="222" rx="150" ry="16" fill="rgba(120,60,10,.16)" />
      {/* handi */}
      <path d="M92 138 C96 204 142 228 200 228 C258 228 304 204 308 138 Z" fill="url(#cu)" />
      <path d="M120 170 C128 196 150 212 176 217" stroke="rgba(255,255,255,.28)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <ellipse cx="200" cy="138" rx="112" ry="22" fill="#D98035" stroke="#8F3F0B" strokeWidth="2" />
      <ellipse cx="200" cy="136" rx="100" ry="16" fill="#6B2E08" />
      {/* rice */}
      <path d="M100 138 C108 88 158 62 200 60 C242 62 292 88 300 138 C272 152 128 152 100 138Z" fill="url(#rice)" />
      <ellipse cx="170" cy="100" rx="30" ry="12" fill="#F08A24" opacity=".5" transform="rotate(-12 170 100)" />
      <ellipse cx="246" cy="112" rx="26" ry="10" fill="#E8751A" opacity=".45" transform="rotate(10 246 112)" />
      {grains.map((g, i) => (
        <ellipse key={i} cx={g.x} cy={g.y} rx={g.w} ry="1.7" fill={g.hue > 0.4 ? '#FFF6DC' : '#FBE3A0'} transform={`rotate(${g.rot} ${g.x} ${g.y})`} opacity=".9" />
      ))}
      {/* chicken */}
      <ellipse cx="158" cy="96" rx="22" ry="13" fill="#B5651D" transform="rotate(-18 158 96)" />
      <ellipse cx="152" cy="91" rx="10" ry="4" fill="#D98B3F" transform="rotate(-18 152 91)" />
      <ellipse cx="244" cy="102" rx="22" ry="13" fill="#A85A18" transform="rotate(14 244 102)" />
      <ellipse cx="250" cy="97" rx="10" ry="4" fill="#D08239" transform="rotate(14 250 97)" />
      {/* egg */}
      <ellipse cx="200" cy="82" rx="16" ry="11" fill="#FFFDF7" stroke="#EADFC8" />
      <circle cx="200" cy="82" r="5.5" fill="#F6B73C" />
      {/* fried onions + mint */}
      {[[130, 112], [178, 118], [222, 120], [268, 114], [200, 104], [145, 128], [255, 130]].map(([x, y], i) => (
        <path key={i} d={`M${x - 9} ${y} q9 -9 18 0`} stroke="#7A3E10" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      ))}
      {[[186, 70], [214, 70], [200, 62], [130, 100], [272, 104]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="7" ry="3.5" fill="#3F9D4E" transform={`rotate(${i * 40 - 30} ${x} ${y})`} />
      ))}
      {/* steam */}
      {[170, 204, 238].map((x, i) => (
        <path key={x} d={`M${x} 52 C${x - 12} 40 ${x + 10} 30 ${x - 2} ${14 - i * 2}`} stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".75" />
      ))}
      {/* raita + lemon */}
      <path d="M312 198 Q340 244 368 198 Z" fill="#FFFFFF" stroke="#E8DCC6" />
      <ellipse cx="340" cy="198" rx="28" ry="7" fill="#FFF3DC" stroke="#E8DCC6" />
      <circle cx="334" cy="197" r="2" fill="#3F9D4E" />
      <circle cx="346" cy="199" r="2" fill="#3F9D4E" />
      <path d="M40 206 a24 24 0 0 1 48 0 Z" fill="#F4DB5B" />
      <path d="M48 206 a16 16 0 0 1 32 0 Z" fill="#FBEF9A" />
    </>
  );
}

function Momo() {
  const dumplings: [number, number, number][] = [[158, 150, -8], [200, 143, 4], [242, 150, 10], [180, 162, 6], [222, 162, -6], [136, 158, -14], [264, 158, 14]];
  return (
    <>
      <ellipse cx="200" cy="224" rx="150" ry="14" fill="rgba(120,50,20,.16)" />
      {/* steamer */}
      <path d="M86 152 L86 196 C86 222 314 222 314 196 L314 152 Z" fill="#D9A86C" />
      {[120, 150, 180, 210, 240, 270].map((x) => (
        <path key={x} d={`M${x} 160 L${x} 214`} stroke="#B98445" strokeWidth="3" />
      ))}
      <path d="M86 178 C86 198 314 198 314 178" stroke="#B98445" strokeWidth="4" fill="none" />
      <ellipse cx="200" cy="152" rx="114" ry="28" fill="#E6BC82" stroke="#B98445" strokeWidth="3" />
      <ellipse cx="200" cy="152" rx="100" ry="22" fill="#F8E9C9" />
      {dumplings.map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M-19 5 C-19 -20 19 -20 19 5 C9 11 -9 11 -19 5Z" fill="#FFF9EE" stroke="#E4D0AA" strokeWidth="1.5" />
          {[-11, -4, 4, 11].map((px) => (
            <path key={px} d={`M${px} -12 q${px > 0 ? -1 : 1} 7 ${px > 0 ? -2 : 2} 13`} stroke="#E4D0AA" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          ))}
        </g>
      ))}
      {[176, 210, 244].map((x, i) => (
        <path key={x} d={`M${x} 118 C${x - 12} 104 ${x + 10} 94 ${x - 2} ${78 - i * 3}`} stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".8" />
      ))}
      {/* dip + chopsticks */}
      <path d="M318 206 Q346 246 374 206 Z" fill="#FFFFFF" stroke="#EBD7C8" />
      <ellipse cx="346" cy="206" rx="28" ry="7" fill="#D63A1B" />
      <ellipse cx="338" cy="205" rx="9" ry="2.4" fill="#F0805F" opacity=".7" />
      <path d="M296 226 L372 170" stroke="#7A4A1E" strokeWidth="4" strokeLinecap="round" />
      <path d="M306 232 L382 178" stroke="#8A5827" strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

function Dosa() {
  return (
    <>
      <ellipse cx="200" cy="222" rx="160" ry="14" fill="rgba(110,70,10,.16)" />
      {/* katoris at the back */}
      {[[96, 98, '#C8641C', '#E88A3A'], [200, 84, '#FFFFFF', '#E6F2E1'], [304, 98, '#C83A1F', '#E86A4A']].map(([x, y, c, hi], i) => (
        <g key={i}>
          <ellipse cx={+x} cy={+y + 6} rx="34" ry="10" fill="rgba(0,0,0,.1)" />
          <ellipse cx={+x} cy={+y} rx="32" ry="12" fill="#D9DEE3" stroke="#A9B0B8" />
          <ellipse cx={+x} cy={+y - 1} rx="26" ry="8.5" fill={String(c)} stroke={i === 1 ? '#E0E0DA' : 'none'} />
          <ellipse cx={+x - 7} cy={+y - 3} rx="8" ry="2" fill={String(hi)} opacity=".7" />
        </g>
      ))}
      {/* plate */}
      <ellipse cx="200" cy="168" rx="170" ry="46" fill="#F1F2F0" stroke="#D3D6D2" strokeWidth="2" />
      <ellipse cx="200" cy="166" rx="142" ry="35" fill="#FFFFFF" stroke="#E3E5E1" />
      {/* dosa roll */}
      <path d="M62 170 C110 112 290 110 346 160 C312 192 112 202 62 170Z" fill="url(#dosa)" />
      <path d="M62 170 C70 160 84 154 96 150 C90 164 90 178 100 190 C84 186 70 180 62 170Z" fill="#D58A24" />
      <ellipse cx="86" cy="170" rx="9" ry="16" fill="#F2D67E" transform="rotate(-18 86 170)" />
      <ellipse cx="84" cy="168" rx="5" ry="9" fill="#E7B948" transform="rotate(-18 84 168)" />
      {[[140, 150], [190, 140], [240, 142], [290, 154], [165, 172], [225, 170], [270, 172], [120, 168]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx={4 + (i % 3)} ry="2.4" fill="#B96A12" opacity=".55" />
      ))}
      <path d="M118 140 C170 124 260 126 320 148" stroke="rgba(255,255,255,.4)" strokeWidth="4" strokeLinecap="round" fill="none" />
      {[190, 214].map((x, i) => (
        <path key={x} d={`M${x} 60 C${x - 10} 50 ${x + 8} 42 ${x - 2} ${30 - i * 4}`} stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none" opacity=".7" />
      ))}
    </>
  );
}

function Thali() {
  const grains = useMemo(() => {
    const r = rng(21);
    return Array.from({ length: 26 }, () => ({ x: 200 + (r() - 0.5) * 44, y: 86 + (r() - 0.5) * 30, rot: r() * 180 })).filter((g) => (g.x - 200) ** 2 / 400 + (g.y - 86) ** 2 / 190 < 1);
  }, []);
  const katori = (x: number, y: number, fill: string, extra?: ReactNode) => (
    <g>
      <circle cx={x} cy={y + 3} r="26" fill="rgba(0,0,0,.12)" />
      <circle cx={x} cy={y} r="26" fill="#DDE1E5" stroke="#A9B0B8" strokeWidth="1.5" />
      <circle cx={x} cy={y} r="20" fill={fill} />
      <path d={`M${x - 14} ${y - 8} a16 16 0 0 1 12 -8`} stroke="rgba(255,255,255,.5)" strokeWidth="3" strokeLinecap="round" fill="none" />
      {extra}
    </g>
  );
  return (
    <>
      <ellipse cx="200" cy="232" rx="130" ry="12" fill="rgba(110,50,10,.16)" />
      <circle cx="200" cy="134" r="106" fill="url(#steel)" stroke="#8E979F" strokeWidth="2" />
      <circle cx="200" cy="134" r="92" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="2" />
      {katori(138, 100, '#E7B422', [[132, 98], [144, 104], [138, 92]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#C2410C" />))}
      {katori(138, 164, '#B8391A', <circle cx="140" cy="164" r="7" fill="#F6E2B8" opacity=".85" />)}
      {katori(262, 100, '#FFF4DE', [[256, 98], [268, 104]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill="#3F9D4E" />))}
      {katori(262, 164, '#7B8A2A', <circle cx="258" cy="162" r="5" fill="#E8A33C" opacity=".8" />)}
      {/* rice */}
      <ellipse cx="200" cy="90" rx="26" ry="19" fill="#FFFDF6" stroke="#EADFC8" />
      {grains.map((g, i) => <ellipse key={i} cx={g.x} cy={g.y} rx="4" ry="1.4" fill="#EFE3C4" transform={`rotate(${g.rot} ${g.x} ${g.y})`} />)}
      {/* rotis */}
      <ellipse cx="200" cy="176" rx="34" ry="20" fill="#D8A458" />
      <ellipse cx="200" cy="170" rx="34" ry="20" fill="#E8B96C" />
      <ellipse cx="200" cy="164" rx="34" ry="20" fill="#F2C97F" />
      {[[190, 160], [208, 166], [200, 172]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" fill="#C98A3A" opacity=".7" />)}
    </>
  );
}

export function FoodArt({ art, className = '', fit = 'meet' }: { art: ArtKey; className?: string; fit?: 'meet' | 'slice' }) {
  const [c1, c2] = BG[art];
  return (
    <svg className={`food-art ${className}`} viewBox="0 0 400 260" preserveAspectRatio={`xMidYMid ${fit}`} style={{ background: `linear-gradient(180deg, ${c1}, ${c2})` }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`bg-${art}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
        <radialGradient id="glow" cx=".5" cy=".55" r=".6">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cu" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#CF7424" />
          <stop offset="1" stopColor="#8F3F0B" />
        </linearGradient>
        <linearGradient id="rice" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FAE08A" />
          <stop offset="1" stopColor="#EDA73A" />
        </linearGradient>
        <linearGradient id="dosa" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F5C65A" />
          <stop offset="1" stopColor="#D88C26" />
        </linearGradient>
        <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F1F3F5" />
          <stop offset="1" stopColor="#B7BEC5" />
        </linearGradient>
      </defs>
      <circle cx="200" cy="130" r="150" fill="url(#glow)" />
      {art === 'biryani' && <Biryani />}
      {art === 'momo' && <Momo />}
      {art === 'dosa' && <Dosa />}
      {art === 'thali' && <Thali />}
    </svg>
  );
}
