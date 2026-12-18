import { cn } from "@/lib/utils";

// Ringya Voice lockup. Height comes from className (for example "h-7"); width
// stays automatic. `inverse` draws the wordmark for the always-dark auth panel.
// `mark` is the square monogram used in the sidebar.
export function BrandLogo({
  className,
  inverse = false,
  mark = false,
}: {
  className?: string;
  inverse?: boolean;
  mark?: boolean;
}) {
  const word = inverse ? "#f6efe9" : "currentColor";
  if (mark) {
    return (
      <svg viewBox="0 0 32 32" role="img" aria-label="Ringya Voice" className={cn("w-auto select-none", className)}>
        <rect width="32" height="32" rx="8" fill="#9b5b47" />
        <text x="16" y="22.5" textAnchor="middle" fontSize="18" fontWeight="700" fill="#ffffff" fontFamily="ui-sans-serif, system-ui, sans-serif">R</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 198 32" role="img" aria-label="Ringya Voice" className={cn("w-auto select-none", className)}>
      <rect width="32" height="32" rx="8" fill="#9b5b47" />
      <text x="16" y="22.5" textAnchor="middle" fontSize="18" fontWeight="700" fill="#ffffff" fontFamily="ui-sans-serif, system-ui, sans-serif">R</text>
      <text x="42" y="23" fontSize="18" fontWeight="650" fill={word} fontFamily="ui-sans-serif, system-ui, sans-serif">Ringya</text>
      <text x="118" y="23" fontSize="18" fontWeight="560" fill="#9b5b47" fontFamily="ui-sans-serif, system-ui, sans-serif">Voice</text>
    </svg>
  );
}
