import { BTV_LOGO_ALT } from '@/lib/beyond-the-veil/metadata'

export default function BeyondTheVeilLogo({ variant = 'ivory' }: { variant?: 'ivory' | 'copper' }) {
  return (
    <picture className={'btv-logo btv-logo-' + variant}>
      <source type="image/webp" srcSet={'/beyond-the-veil/logo-' + variant + '.webp'} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={'/beyond-the-veil/logo-' + variant + '.png'}
        alt={BTV_LOGO_ALT}
        width={800}
        height={401}
        loading={variant === 'copper' ? 'lazy' : 'eager'}
      />
    </picture>
  )
}
