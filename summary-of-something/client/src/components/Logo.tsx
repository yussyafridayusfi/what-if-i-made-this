export default function Logo({ size = 28, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#2547ea" />
        <path d="M9 21v-4M14 21v-9M19 21v-6M24 21V9" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      {withText && <span className="text-lg font-semibold tracking-tight">Insightly</span>}
    </span>
  );
}
