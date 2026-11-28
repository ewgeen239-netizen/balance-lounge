import { clamp01, easeInCubic, easeInOut, easeOutBack, easeOutCubic, hash, lerp } from "./motion";
import { Wisps } from "./Smoke";

export type HookahKey =
  | "vase" | "water" | "shaft" | "tray" | "bowl" | "tobacco" | "hmd" | "hose" | "coals" | "heat" | "smoke";
export type HookahState = Record<HookahKey, number>;

// Drawn in a 400 × 580 box, centre line x = 200, standing on y ≈ 548.
const VASE =
  "M182 380 L182 400 C182 415 120 424 120 470 C120 516 156 542 200 542 C244 542 280 516 280 470 C280 424 218 415 218 400 L218 380 Z";
const HOSE = "M240 327 C300 324 342 372 340 432 C338 498 298 536 336 550 C362 558 370 528 368 506";
const STEM_BOTTOM = 508;

function waterPath(level: number, time: number, amp: number) {
  let d = `M116 ${level.toFixed(2)}`;
  for (let x = 116; x <= 284; x += 7) {
    d += ` L${x} ${(level + Math.sin(x * 0.075 + time * 2.6) * amp).toFixed(2)}`;
  }
  return d + " L284 550 L116 550 Z";
}

/**
 * Premium hookah that assembles itself: crystal vase → water → gold shaft →
 * tray → clay bowl → tobacco → heat plate → hose → coals → bubbling, smoke.
 * Every part is driven by its own 0..1 stage value in `s`.
 */
export function HookahArt({ s, time }: { s: HookahState; time: number }) {
  const vaseDraw = easeInOut(clamp01(s.vase / 0.7));
  const vaseFill = clamp01((s.vase - 0.45) / 0.55);
  const level = lerp(546, 452, easeInOut(s.water));
  const shaftY = -600 * (1 - easeOutCubic(s.shaft));
  const shaftO = clamp01(s.shaft * 4);
  const trayY = -340 * (1 - easeOutBack(s.tray));
  const bowlY = -300 * (1 - easeOutBack(s.bowl));
  const hmdY = -220 * (1 - easeOutBack(s.hmd));
  const hose = easeInOut(s.hose);
  const heat = easeInOut(s.heat);
  const smoke = s.smoke;
  const bubbles = Math.max(clamp01((s.heat - 0.55) / 0.45), smoke);
  const pouring = s.water > 0 && s.water < 1;
  const amp = pouring ? 2.6 : 1 + bubbles * 1.4;

  // Water poured into the open neck before the shaft goes in.
  const streamTop = s.water < 0.78 ? -60 : lerp(-60, level, easeInCubic((s.water - 0.78) / 0.22));

  return (
    <g>
      <clipPath id="bi-vase">
        <path d={VASE} />
      </clipPath>

      {/* Warm reflection on the counter */}
      <ellipse cx={200} cy={548} rx={120} ry={9} fill="#e6a15a" opacity={0.22 * vaseFill} filter="url(#bi-blur8)" />
      {heat > 0 && (
        <ellipse cx={200} cy={470} rx={90} ry={70} fill="url(#bi-ember)" opacity={0.18 * heat} />
      )}

      {/* Inside the crystal: water, smoke, bubbles */}
      <g clipPath="url(#bi-vase)">
        {s.water > 0 && (
          <>
            <path d={waterPath(level, time, amp)} fill="url(#bi-water)" />
            <path
              d={waterPath(level, time, amp).split(" L284 550")[0]}
              fill="none"
              stroke="#ffd9a8"
              strokeOpacity={0.55}
              strokeWidth={1}
            />
          </>
        )}
        {smoke > 0 && (
          <g filter="url(#bi-blur8)">
            <rect x={116} y={370} width={168} height={Math.max(0, level - 370)} fill="#f4ede6" opacity={0.2 * smoke} />
            {[0, 1, 2].map((i) => (
              <ellipse
                key={i}
                cx={200 + Math.sin(time * 0.9 + i * 2.1) * 34}
                cy={level - 18 - i * 12 + Math.sin(time * 1.3 + i) * 4}
                rx={46}
                ry={16}
                fill="#fbf6f0"
                opacity={0.3 * smoke}
              />
            ))}
          </g>
        )}
        {bubbles > 0 &&
          Array.from({ length: 11 }, (_, i) => {
            const u = (time * 0.95 + i * 0.37 + hash(i) * 0.5) % 1;
            const y = STEM_BOTTOM - u * (STEM_BOTTOM - level);
            return (
              <circle
                key={i}
                cx={200 + Math.sin(u * 8 + i) * 7 + (hash(i + 3) - 0.5) * 12}
                cy={y}
                r={1.4 + u * 2.6}
                fill="none"
                stroke="#fff2df"
                strokeWidth={0.9}
                opacity={bubbles * (0.85 - u * 0.4)}
              />
            );
          })}
      </g>

      {/* Down-stem, seen through the glass */}
      <g transform={`translate(0 ${shaftY})`} opacity={shaftO * 0.7}>
        <rect x={196} y={384} width={8} height={STEM_BOTTOM - 384} rx={2} fill="url(#bi-gold)" />
        <rect x={193} y={STEM_BOTTOM - 6} width={14} height={6} rx={2} fill="url(#bi-gold)" />
      </g>

      {/* Crystal vase */}
      <path d={VASE} fill="url(#bi-glass)" opacity={vaseFill} />
      <path
        d={VASE}
        fill="none"
        stroke="#f4e7d6"
        strokeOpacity={0.75}
        strokeWidth={1.4}
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1 - vaseDraw}
      />
      {/* facet lines — cut crystal */}
      <g opacity={0.22 * vaseFill} stroke="#fff" strokeWidth={0.8} fill="none">
        <path d="M160 432 C150 470 156 510 172 532" />
        <path d="M200 424 L200 540" />
        <path d="M240 432 C250 470 244 510 228 532" />
      </g>
      <path
        d="M132 452 C136 430 160 420 178 412"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.4 * vaseFill}
        strokeWidth={3}
        strokeLinecap="round"
      />
      {pouring && (
        <rect x={198.6} y={streamTop} width={2.8} height={Math.max(0, level - streamTop)} rx={1.4} fill="url(#bi-stream)" />
      )}
      <rect x={178} y={376} width={44} height={7} rx={2} fill="url(#bi-gold)" opacity={vaseFill} />

      {/* Hose — drawn out of the port, ends in a gold mouthpiece */}
      {hose > 0 && (
        <g>
          <path
            d={HOSE}
            fill="none"
            stroke="url(#bi-hose)"
            strokeWidth={8.5}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - hose}
          />
          <path
            d={HOSE}
            fill="none"
            stroke="#f0c088"
            strokeOpacity={0.35}
            strokeWidth={1.2}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - hose}
            transform="translate(-1.6 -1.6)"
          />
          <g opacity={clamp01((s.hose - 0.82) / 0.18)} transform={`translate(0 ${10 * (1 - easeOutCubic(clamp01((s.hose - 0.82) / 0.18)))})`}>
            <rect x={363} y={468} width={10} height={40} rx={3} fill="url(#bi-gold)" />
            <rect x={361} y={496} width={14} height={9} rx={2} fill="url(#bi-gold)" />
            <rect x={362} y={462} width={12} height={7} rx={2.5} fill="url(#bi-gold)" />
          </g>
        </g>
      )}

      {/* Gold shaft */}
      <g transform={`translate(0 ${shaftY})`} opacity={shaftO}>
        <rect x={176} y={362} width={48} height={20} rx={4} fill="url(#bi-gold)" />
        <rect x={190} y={288} width={20} height={78} fill="url(#bi-gold)" />
        <rect x={208} y={322} width={30} height={9} rx={3} fill="url(#bi-gold)" />
        <rect x={233} y={319.5} width={8} height={14} rx={2} fill="url(#bi-gold)" />
        <ellipse cx={200} cy={268} rx={22} ry={27} fill="url(#bi-gold)" />
        <ellipse cx={193} cy={260} rx={5} ry={10} fill="#fff" opacity={0.28} />
        <rect x={183} y={236} width={34} height={7} rx={3} fill="url(#bi-gold)" />
        <rect x={192} y={160} width={16} height={80} fill="url(#bi-gold)" />
        <rect x={186} y={198} width={28} height={5} rx={2} fill="url(#bi-gold)" />
        <rect x={184} y={152} width={32} height={9} rx={3} fill="url(#bi-gold)" />
      </g>

      {/* Tray */}
      {s.tray > 0 && (
        <g transform={`translate(0 ${trayY})`} opacity={clamp01(s.tray * 4)}>
          <ellipse cx={200} cy={153} rx={76} ry={12} fill="url(#bi-goldV)" />
          <ellipse cx={200} cy={150} rx={74} ry={9} fill="url(#bi-gold)" />
          <ellipse cx={200} cy={150} rx={62} ry={6.4} fill="#2a1a0e" opacity={0.6} />
        </g>
      )}

      {/* Bowl neck (part of the shaft, in front of the tray) */}
      <g transform={`translate(0 ${shaftY})`} opacity={shaftO}>
        <rect x={194} y={110} width={12} height={46} fill="url(#bi-gold)" />
      </g>

      {/* Clay bowl */}
      {s.bowl > 0 && (
        <g transform={`translate(0 ${bowlY})`} opacity={clamp01(s.bowl * 4)}>
          <path d="M165 72 L235 72 C233 90 222 104 213 112 L187 112 C178 104 167 90 165 72 Z" fill="url(#bi-bowl)" />
          <path d="M170 90 L230 90" stroke="#e6a15a" strokeOpacity={0.55} strokeWidth={1} />
          <path d="M175 98 L225 98" stroke="#e6a15a" strokeOpacity={0.3} strokeWidth={0.8} />
          <rect x={162} y={68} width={76} height={6} rx={3} fill="url(#bi-gold)" />
        </g>
      )}

      {/* Tobacco: flakes fall in, the mound rises */}
      {s.tobacco > 0 && (
        <g>
          <path
            d="M168 70 Q200 54 232 70 Z"
            fill="url(#bi-tobacco)"
            transform={`translate(0 70) scale(1 ${easeOutCubic(s.tobacco)}) translate(0 -70)`}
          />
          {Array.from({ length: 16 }, (_, i) => {
            const d = (i / 16) * 0.7;
            const t = clamp01((s.tobacco - d) / 0.3);
            if (t <= 0 || t >= 1) return null;
            const x = 174 + hash(i + 20) * 52;
            const y = lerp(-60, 66, easeInCubic(t));
            return (
              <rect
                key={i}
                x={x}
                y={y}
                width={4}
                height={2.2}
                rx={1}
                fill={i % 3 ? "#8a3a24" : "#5a2016"}
                transform={`rotate(${i * 40 + t * 220} ${x + 2} ${y + 1})`}
              />
            );
          })}
        </g>
      )}

      {/* Heat-management plate */}
      {s.hmd > 0 && (
        <g transform={`translate(0 ${hmdY})`} opacity={clamp01(s.hmd * 4)}>
          <rect x={168} y={58} width={64} height={10} rx={5} fill="url(#bi-gold)" />
          {[180, 192, 204, 216].map((x) => (
            <rect key={x} x={x} y={61.5} width={6} height={2.4} rx={1.2} fill="#2a1a0e" opacity={0.7} />
          ))}
        </g>
      )}

      {/* Coals */}
      {s.coals > 0 && (
        <g>
          {heat > 0 && (
            <ellipse cx={200} cy={50} rx={70} ry={34} fill="url(#bi-ember)" opacity={0.75 * heat} filter="url(#bi-blur8)" />
          )}
          {[0, 1, 2].map((i) => {
            const t = clamp01((s.coals - i * 0.22) / 0.56);
            if (t <= 0) return null;
            const x = 171 + i * 20.5;
            const y = 41 - 240 * (1 - easeOutBack(t));
            const flick = 0.82 + 0.18 * Math.sin(time * 6.3 + i * 2.1) * Math.sin(time * 2.7 + i);
            return (
              <g key={i} opacity={clamp01(t * 4)}>
                <rect x={x} y={y} width={17} height={17} rx={3} fill="#2b2624" />
                <rect x={x} y={y} width={17} height={17} rx={3} fill="url(#bi-coalHot)" opacity={heat * flick} />
                <rect
                  x={x + 0.5}
                  y={y + 0.5}
                  width={16}
                  height={16}
                  rx={3}
                  fill="none"
                  stroke="#fff"
                  strokeOpacity={0.12 + 0.2 * heat}
                  strokeWidth={1}
                />
              </g>
            );
          })}
          {heat > 0.4 &&
            Array.from({ length: 7 }, (_, i) => {
              const u = (time * 0.75 + i * 0.163) % 1;
              return (
                <circle
                  key={i}
                  cx={200 + (i - 3) * 8 + Math.sin(u * 9 + i) * 7}
                  cy={42 - u * 80}
                  r={1.3 * (1 - u) + 0.2}
                  fill="#ffd38a"
                  opacity={(heat - 0.4) * 1.6 * (1 - u)}
                />
              );
            })}
        </g>
      )}

      {/* Smoke from the top and from the mouthpiece */}
      <Wisps x={200} y={40} time={time} intensity={smoke * 0.8} n={4} rise={170} spread={22} size={18} speed={0.3} />
      <Wisps x={368} y={460} time={time} intensity={smoke} n={5} rise={150} spread={30} size={24} speed={0.26} seed={0.4} />
    </g>
  );
}
