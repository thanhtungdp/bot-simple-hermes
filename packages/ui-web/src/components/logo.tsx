import { BRAND_NAME, LOGO } from '@simple/brand'

export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg role="img" aria-label={BRAND_NAME} width={size} height={size} viewBox={LOGO.viewBox}>
      <path d={LOGO.bubble} className="fill-logo" />
      <path
        d={LOGO.face}
        className="stroke-logo-face"
        fill="none"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
    </svg>
  )
}
