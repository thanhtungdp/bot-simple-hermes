import { PROVIDER_LOGOS, type ProviderName } from '@simple/brand'

export function ProviderLogo({ provider, size = 20 }: { provider: ProviderName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
      {PROVIDER_LOGOS[provider].paths.map(([color, path]) => (
        <path key={color} d={path} fill={color} />
      ))}
    </svg>
  )
}
