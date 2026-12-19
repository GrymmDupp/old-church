import { PUBLIC_CALENDARS } from '@/lib/community/site'
import { muted, link } from './ui'

/** The public Google Calendar the church already publishes on its Squarespace pages (read-only embed). */
export default function CalendarEmbed({ which, title }: { which: keyof typeof PUBLIC_CALENDARS; title: string }) {
  const src = PUBLIC_CALENDARS[which]
  return (
    <div>
      <iframe src={src} title={title} style={{ border: 0, width: '100%', height: 520 }} loading="lazy" />
      <p style={muted}>Live calendar from the church’s public site. <a href={src} style={link} target="_blank" rel="noreferrer">Open in a new tab</a>.</p>
    </div>
  )
}
