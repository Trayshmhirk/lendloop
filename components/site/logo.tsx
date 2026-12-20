import Link from "next/link";

// A small loan tag as the mark, echoing the tool tags; the wordmark is in the display face.
export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center gap-2 font-display text-xl font-bold tracking-tight text-ink"
    >
      <LogoMark />
      LendLoop
    </Link>
  );
}

export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <path
        d="M5 9.5A3.5 3.5 0 0 1 8.5 6H21l6 6v12.5a3.5 3.5 0 0 1-3.5 3.5h-15A3.5 3.5 0 0 1 5 24.5z"
        fill="#EFE3BF"
        stroke="#2E6A4F"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="11" cy="12" r="2.25" fill="#F4F6F3" stroke="#2E6A4F" strokeWidth="1.5" />
      <path d="M10 20h12M10 23.5h7" stroke="#2E6A4F" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
