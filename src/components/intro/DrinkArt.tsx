import { clamp01, easeInCubic, easeInOut, easeOutBack, easeOutCubic, lerp } from "./motion";

export type DrinkKey = "glass" | "pour" | "garnish" | "pick" | "shine";
export type DrinkState = Record<DrinkKey, number>;

// Coupe glass drawn around x = 0, standing on y ≈ 548 (same counter as the hookah).
const BOWL = "M-75 345 C-72 385 -34 407 0 407 C34 407 72 385 75 345 Z";
const BOWL_OPEN = "M-75 345 C-72 385 -34 407 0 407 C34 407 72 385 75 345";
const STAR = "M0 -7 L1.3 -1.3 L7 0 L1.3 1.3 L0 7 L-1.3 1.3 L-7 0 L-1.3 -1.3 Z";

/**
 * Signature cocktail that builds itself: the coupe is drawn in light, chilled,
 * the drink is poured, then an orange wheel and a cherry on a gold pick.
 */
export function DrinkArt({ s, time }: { s: DrinkState; time: number }) {
  const rim = easeInOut(clamp01(s.glass / 0.5));
  const stem = easeInOut(clamp01((s.glass - 0.35) / 0.35));
  const foot = easeInOut(clamp01((s.glass - 0.6) / 0.4));
  const fill = clamp01((s.glass - 0.6) / 0.4);

  const pouring = s.pour > 0 && s.pour < 1;
  const level = lerp(409, 352, easeInOut(clamp01((s.pour - 0.06) / 0.94))) + (pouring ? Math.sin(time * 5) * 0.8 : 0);
  const streamTop = s.pour < 0.8 ? 150 : lerp(150, level, easeInCubic((s.pour - 0.8) / 0.2));

  const g = easeOutBack(s.garnish);
  const pk = easeOutCubic(s.pick);

  return (
    <g>
      <clipPath id="bi-coupe">
        <path d={BOWL} />
      </clipPath>

      <ellipse cx={0} cy={548} rx={70} ry={6} fill="#e6a15a" opacity={0.2 * fill} filter="url(#bi-blur8)" />
      {s.shine > 0 && (
        <ellipse cx={0} cy={380} rx={70} ry={40} fill="url(#bi-ember)" opacity={0.22 * s.shine} filter="url(#bi-blur8)" />
      )}

      {/* The drink */}
      {s.pour > 0 && (
        <g clipPath="url(#bi-coupe)">
          <rect x={-80} y={level} width={160} height={70} fill="url(#bi-liquid)" />
          <ellipse cx={0} cy={level} rx={76} ry={4.5} fill="#ffc690" opacity={0.45} />
          {pouring &&
            [0, 1].map((i) => {
              const u = (time * 1.6 + i * 0.5) % 1;
              return (
                <ellipse
                  key={i}
                  cx={0}
                  cy={level}
                  rx={4 + u * 30}
                  ry={1 + u * 3}
                  fill="none"
                  stroke="#ffd2a4"
                  strokeWidth={0.8}
                  opacity={(1 - u) * 0.6}
                />
              );
            })}
        </g>
      )}
      {pouring && (
        <rect x={-1.6} y={streamTop} width={3.2} height={Math.max(0, level - streamTop)} rx={1.6} fill="url(#bi-pour)" />
      )}

      {/* Cherry on a gold pick */}
      {s.pick > 0 && (
        <g transform={`translate(${-70 * (1 - pk)} ${-110 * (1 - pk)})`} opacity={clamp01(s.pick * 3)}>
          <line x1={-50} y1={296} x2={-8} y2={392} stroke="url(#bi-gold)" strokeWidth={2.2} strokeLinecap="round" />
          <circle cx={-50} cy={296} r={3.6} fill="url(#bi-goldV)" />
          <path d="M-31 334 C-28 322 -22 316 -14 312" stroke="#3a1a0c" strokeWidth={1.4} fill="none" />
          <circle cx={-31} cy={341} r={8.6} fill="url(#bi-cherry)" />
          <ellipse cx={-34} cy={337.5} rx={2.6} ry={1.6} fill="#fff" opacity={0.7} />
        </g>
      )}

      {/* Glass */}
      <path d={BOWL} fill="url(#bi-glass)" opacity={fill} />
      <rect x={-2.6} y={407} width={5.2} height={133} fill="url(#bi-glass)" opacity={fill} />
      <g fill="none" stroke="#f4e7d6" strokeOpacity={0.78} strokeWidth={1.3}>
        <path d={BOWL_OPEN} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - rim} />
        <ellipse cx={0} cy={345} rx={75} ry={6.5} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - rim} />
        <path d="M-3 407 L-2.2 540" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - stem} />
        <path d="M3 407 L2.2 540" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - stem} />
        <ellipse cx={0} cy={414} rx={6} ry={3.6} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - stem} />
        <ellipse cx={0} cy={542} rx={46} ry={6} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - foot} />
      </g>
      <ellipse cx={0} cy={345} rx={75} ry={6.5} fill="none" stroke="#f0c088" strokeWidth={1.4} opacity={0.6 * fill} />
      <path
        d="M-63 356 C-59 376 -42 391 -22 398"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.4 * fill}
        strokeWidth={2.6}
        strokeLinecap="round"
      />

      {/* Orange wheel on the rim */}
      {s.garnish > 0 && (
        <g
          transform={`translate(0 ${-240 * (1 - g)}) rotate(${-140 * (1 - easeOutCubic(s.garnish))} 60 334)`}
          opacity={clamp01(s.garnish * 4)}
        >
          <circle cx={60} cy={334} r={21} fill="#d9731c" />
          <circle cx={60} cy={334} r={18} fill="url(#bi-orange)" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <line
                key={i}
                x1={60}
                y1={334}
                x2={60 + Math.cos(a) * 16}
                y2={334 + Math.sin(a) * 16}
                stroke="#fff4dc"
                strokeOpacity={0.75}
                strokeWidth={1}
              />
            );
          })}
          <circle cx={60} cy={334} r={2.4} fill="#fff4dc" />
        </g>
      )}

      {/* Glints */}
      {s.shine > 0 &&
        [
          [-52, 343],
          [38, 349],
          [0, 470],
        ].map(([x, y], i) => {
          const k = s.shine * Math.pow(0.5 + 0.5 * Math.sin(time * 3 + i * 2.2), 2);
          return <path key={i} d={STAR} fill="#fff4dc" transform={`translate(${x} ${y}) scale(${k})`} />;
        })}
    </g>
  );
}
