// Social links with brand glyphs, styled to the site (monochrome, neon on hover).
// Instagram and Facebook only: WhatsApp and Telegram are not used by the bar.

type Props = {
  instagram?: string;
  facebook?: string;
  size?: "sm" | "md";
  className?: string;
};

const ICONS: Record<string, React.ReactNode> = {
  instagram: (
    <>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  facebook: (
    <path d="M14.5 8.5h2V5.7h-2.3c-2 0-3.2 1.2-3.2 3.3v1.7H9v2.7h2v6.9h2.8v-6.9h2.2l.4-2.7h-2.6V9.4c0-.6.3-.9 1.1-.9z" fill="currentColor" stroke="none" />
  ),
};

const LABEL: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
};

export function SocialLinks({ instagram, facebook, size = "md", className = "" }: Props) {
  const entries = Object.entries({ instagram, facebook }).filter(
    ([, url]) => url && url.trim()
  ) as [string, string][];
  if (!entries.length) return null;

  const ic = size === "sm" ? 16 : 18;
  const pad = size === "sm" ? "px-3 py-1.5" : "px-3.5 py-2";

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {entries.map(([key, url]) => (
        <a
          key={key}
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-label={LABEL[key]}
          className={`group flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] ${pad} text-neutral-300 transition hover:border-neon hover:text-neon hover:shadow-glow`}
        >
          <svg width={ic} height={ic} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            {ICONS[key]}
          </svg>
          <span className="text-xs font-medium tracking-wide sm:text-sm">{LABEL[key]}</span>
        </a>
      ))}
    </div>
  );
}
