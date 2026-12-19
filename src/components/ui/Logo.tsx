import Link from "next/link";

export function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="34" fill="#1E2A78" />
      <path d="M48 22a19 19 0 1 0 0 28" fill="none" stroke="#14B8A6" strokeWidth="9" strokeLinecap="round" />
      <path d="M32 28l16 16M48 28L32 44" stroke="#FFC83D" strokeWidth="6" strokeLinecap="round" />
      <circle cx="60" cy="12" r="6" fill="#FF7A6B" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" aria-label="CoalesceX Jr home" className="flex items-center gap-2.5 no-underline">
      <LogoMark />
      <span className={`text-[26px] font-black tracking-tight ${light ? "text-white" : "text-navy-800"}`}>
        Coalesce<span className={light ? "text-teal-500" : "text-teal-600"}>X</span>
      </span>
      <span className="rounded-full bg-sun-400 px-2.5 py-0.5 text-sm font-black text-navy-800">Jr</span>
    </Link>
  );
}
