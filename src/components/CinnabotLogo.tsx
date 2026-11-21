/**
 * Logo de Cinnabot (orejas de Cinnamoroll, visor oscuro, ojos cian y antena).
 * Variantes de color, versión "cara" para avatares y estados animados.
 */
import React from "react";

export type LogoVariant = "cielo" | "rosa" | "noche" | "menta" | "auto";
export type LogoMood = "idle" | "thinking" | "happy" | "listening" | "talking";
/** Expresiones del personaje (modo voz): cambian ojos, boca, orejas y extras (?, puntitos, brillos). */
export type Expresion = "neutral" | "feliz" | "explica" | "piensa" | "confundido" | "sorprendido" | "celebra" | "preocupado";

const PALETTES: Record<Exclude<LogoVariant, "auto">, Record<string, string>> = {
  cielo: { line: "#6a9fe3", fill: "#fbfdff", shade: "#d7e8fb", visor: "#2e3b5b", eye: "#93ecfb", glow: "#7ee8ff", bulb: "#b7d9fb", spark: "#eef7ff" },
  rosa: { line: "#ee8bb8", fill: "#fffafd", shade: "#ffdcec", visor: "#3a2943", eye: "#ffc4e3", glow: "#ff9fd0", bulb: "#ffc9e3", spark: "#fff1f8" },
  noche: { line: "#8fb8ff", fill: "#eef4ff", shade: "#c2d6fb", visor: "#121a33", eye: "#7ef2ff", glow: "#5fe6ff", bulb: "#9cc4ff", spark: "#e6f1ff" },
  menta: { line: "#4dbfa2", fill: "#fbfffd", shade: "#d3f5ec", visor: "#21403b", eye: "#a7ffe9", glow: "#7dffde", bulb: "#bff3e5", spark: "#effffa" },
};

let uid = 0;

export function CinnabotLogo({
  variant = "auto",
  mood = "idle",
  crop = "full",
  className = "",
  title = "Cinnabot",
  animated = true,
  svgRef,
  expr = "neutral",
}: {
  variant?: LogoVariant;
  mood?: LogoMood;
  /** "full" = logo completo (ancho); "face" = cabeza y parte de las orejas (para avatares redondos) */
  crop?: "full" | "face";
  className?: string;
  title?: string;
  animated?: boolean;
  /** Para animar desde fuera con variables CSS: --cb-talk (boca, 0..1), --cb-level (voz, 0..1), --cb-look-x/-y (mirada, -1..1) */
  svgRef?: React.Ref<SVGSVGElement>;
  expr?: Expresion;
}) {
  const id = React.useMemo(() => `cb${++uid}`, []);
  const vars =
    variant === "auto"
      ? undefined
      : (Object.fromEntries(Object.entries(PALETTES[variant]).map(([k, v]) => [`--cb-${k}`, v])) as React.CSSProperties);
  const viewBox = crop === "face" ? "330 180 876 600" : "100 190 1336 580";
  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className={`cinnabot-logo ${animated ? "cb-anim" : ""} cb-${mood} cb-x-${expr} ${className}`}
      style={vars}
      role="img"
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter id={`${id}g`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <g id={`${id}ear`}>
          <path
            d="M568 398 C 548 388 520 382 500 384 C 440 390 400 425 350 466 C 300 507 255 528 205 532 C 150 536 116 578 118 628 C 121 690 182 730 262 730 C 340 730 405 700 455 645 L 455 560 Z"
            fill="var(--cb-fill)"
          />
          <path d="M132 604 C 150 655 215 676 272 672 C 340 668 400 640 446 594 L 452 640 C 402 690 340 716 262 716 C 192 716 142 684 132 640 Z" fill="var(--cb-shade)" />
          <path
            d="M568 398 C 548 388 520 382 500 384 C 440 390 400 425 350 466 C 300 507 255 528 205 532 C 150 536 116 578 118 628 C 121 690 182 730 262 730 C 340 730 405 700 455 645"
            fill="none"
            stroke="var(--cb-line)"
            strokeWidth="20"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M478 532 C 452 575 440 615 455 655" fill="none" stroke="var(--cb-line)" strokeWidth="18" strokeLinecap="round" />
        </g>
      </defs>
      <title>{title}</title>
      {/* antena */}
      <g className="cb-antenna">
        <rect x="757" y="300" width="30" height="58" rx="4" fill="var(--cb-line)" />
        <circle className="cb-bulb-glow" cx="772" cy="264" r="62" fill="var(--cb-glow)" filter={`url(#${id}g)`} opacity="0" />
        <circle cx="772" cy="264" r="52" fill="var(--cb-bulb)" stroke="var(--cb-line)" strokeWidth="18" />
        <circle cx="757" cy="250" r="24" fill="var(--cb-spark)" />
      </g>
      {/* extras de las expresiones (ocultos salvo en su expresión) */}
      <g className="cb-dots" fill="var(--cb-line)">
        <circle cx="880" cy="250" r="16" />
        <circle cx="935" cy="215" r="20" />
        <circle cx="1000" cy="175" r="25" />
      </g>
      <text className="cb-q" x="1110" y="380" fontSize="190" fontWeight="900" fill="var(--cb-line)" fontFamily="system-ui, sans-serif">?</text>
      <g className="cb-sparkles" fill="#ffd27a">
        <path d="M300 300 l14 38 38 14 -38 14 -14 38 -14 -38 -38 -14 38 -14z" />
        <path d="M1250 270 l11 30 30 11 -30 11 -11 30 -11 -30 -30 -11 30 -11z" fill="#ff9fd0" />
        <path d="M1210 470 l8 22 22 8 -22 8 -8 22 -8 -22 -22 -8 22 -8z" fill="#7ee8ff" />
        <path d="M380 470 l8 22 22 8 -22 8 -8 22 -8 -22 -22 -8 22 -8z" fill="#b69cff" />
      </g>
      {/* cabeza */}
      <path
        d="M455 645 C 470 700 520 730 600 738 C 700 748 840 748 940 738 C 1016 730 1066 700 1081 645 C 1096 595 1082 545 1058 532 C 1040 470 1010 425 968 398 C 890 360 646 360 568 398 C 526 425 496 470 478 532 C 454 545 440 595 455 645 Z"
        fill="var(--cb-fill)"
        stroke="var(--cb-line)"
        strokeWidth="20"
        strokeLinejoin="round"
      />
      <g className="cb-ear cb-ear-l">
        <use href={`#${id}ear`} />
      </g>
      <g className="cb-ear cb-ear-r">
        <use href={`#${id}ear`} transform="translate(1536 0) scale(-1 1)" />
      </g>
      {/* visor */}
      <rect x="518" y="488" width="506" height="194" rx="96" fill="var(--cb-visor)" />
      <g className="cb-eyes">
        <g filter={`url(#${id}g)`} opacity=".75" fill="var(--cb-glow)">
          <rect x="606" y="540" width="54" height="92" rx="27" />
          <rect x="882" y="540" width="54" height="92" rx="27" />
        </g>
        <rect className="cb-eye cb-eye-l" x="606" y="540" width="54" height="92" rx="27" fill="var(--cb-eye)" />
        <rect className="cb-eye cb-eye-r" x="882" y="540" width="54" height="92" rx="27" fill="var(--cb-eye)" />
        <g className="cb-eyes-happy" fill="none" stroke="var(--cb-eye)" strokeWidth="22" strokeLinecap="round">
          <path d="M600 606 Q633 548 666 606" />
          <path d="M876 606 Q909 548 942 606" />
        </g>
      </g>
      <g className="cb-blush" fill="#ff9ec7">
        <ellipse cx="572" cy="640" rx="30" ry="15" />
        <ellipse cx="970" cy="640" rx="30" ry="15" />
      </g>
      <path className="cb-mouth" d="M722 606 C 722 640 762 636 772 610 C 782 636 822 640 822 606" fill="none" stroke="var(--cb-eye)" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      <path className="cb-mouth-alt cb-mouth-smile" d="M708 606 Q772 672 836 606" fill="none" stroke="var(--cb-eye)" strokeWidth="15" strokeLinecap="round" />
      <ellipse className="cb-mouth-alt cb-mouth-o" cx="772" cy="628" rx="24" ry="28" fill="#14203f" stroke="var(--cb-eye)" strokeWidth="11" />
      <path className="cb-mouth-alt cb-mouth-wavy" d="M714 626 q14.5 -16 29 0 t29 0 t29 0 t29 0" fill="none" stroke="var(--cb-eye)" strokeWidth="12" strokeLinecap="round" />
      <path className="cb-mouth-alt cb-mouth-sad" d="M720 644 Q772 600 824 644" fill="none" stroke="var(--cb-eye)" strokeWidth="14" strokeLinecap="round" />
      <g className="cb-mouth-open">
        <ellipse cx="772" cy="630" rx="50" ry="42" fill="var(--cb-eye)" />
        <ellipse cx="772" cy="634" rx="36" ry="30" fill="#14203f" />
        <ellipse cx="772" cy="652" rx="24" ry="13" fill="#ff8fb8" />
      </g>
    </svg>
  );
}

/** Avatar redondo de cristal con la cara de Cinnabot. */
export function CinnabotAvatar({ size = 36, mood = "idle", variant = "auto", className = "" }: { size?: number; mood?: LogoMood; variant?: LogoVariant; className?: string }) {
  return (
    <span
      className={`cinnabot-avatar inline-grid place-items-center rounded-full shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <CinnabotLogo crop="face" mood={mood} variant={variant} className="w-[150%] max-w-none h-auto -mb-[14%]" title="" />
    </span>
  );
}

export default CinnabotLogo;
