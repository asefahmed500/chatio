import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * ChatIO logo mark — a chat bubble whose tail forms an electric pulse,
 * rendered in the brand gradient. Pure SVG, scales to any size.
 */
export function LogoMark({
  className,
  size = 32,
}: {
  className?: string
  size?: number
}) {
  const id = React.useId()
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--brand-from)" />
          <stop offset="1" stopColor="var(--brand-to)" />
        </linearGradient>
      </defs>
      {/* rounded-square bubble */}
      <rect x="4" y="6" width="40" height="32" rx="11" fill={`url(#${id}-bg)`} />
      {/* bubble tail */}
      <path d="M15 36.5 12.5 44l9.5-5.5" fill={`url(#${id}-bg)`} />
      {/* pulse line inside the bubble */}
      <path
        d="M12 22h6l3.5-7 5 14 3.5-7h6"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Mark + wordmark lockup. */
export function Logo({
  className,
  size = 28,
  wordmarkClassName,
}: {
  className?: string
  size?: number
  wordmarkClassName?: string
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark size={size} />
      <span
        className={cn(
          "font-semibold tracking-[-0.02em]",
          wordmarkClassName
        )}
        style={{ fontSize: size * 0.52 }}
      >
        Chat<span className="text-primary">IO</span>
      </span>
    </span>
  )
}
