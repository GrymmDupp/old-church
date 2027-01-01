'use client'
import { useEffect, useRef, useState } from 'react'
import { btn, input } from './ui'
import { checkMinorPostSafety } from '@/lib/community/minor-safety-check'
import MinorSafetyWarning from './MinorSafetyWarning'

// Small built-in emoji picker: categories + search by name. Inserts at the cursor.
const EMOJI: { cat: string; icon: string; items: [string, string][] }[] = [
  { cat: 'Smileys', icon: '😊', items: [
    ['😀','grinning happy smile'],['😃','happy smile'],['😄','happy laugh smile'],['😁','beaming grin'],['😆','laughing'],['😅','sweat smile relieved'],
    ['🤣','rolling laughing'],['😂','tears joy laughing'],['🙂','slight smile'],['😉','wink'],['😊','blush smile'],['😇','angel halo'],
    ['🥰','love hearts smiling'],['😍','heart eyes love'],['🤩','star struck'],['😘','kiss'],['😋','yum delicious'],['😜','wink tongue'],
    ['🤪','zany silly'],['🤗','hug hugging'],['🤭','giggle hand mouth'],['🤫','shush quiet'],['🤔','thinking'],['😌','relieved calm'],
    ['😴','sleeping'],['😎','cool sunglasses'],['🥳','party celebrate'],['😏','smirk'],['😢','crying sad'],['😭','sobbing crying'],
    ['😤','frustrated steam'],['🥺','pleading puppy eyes'],['😳','flushed surprised'],['😱','scream shocked'],['🤯','mind blown'],['🫶','heart hands love'],
  ] },
  { cat: 'People', icon: '👋', items: [
    ['👋','wave hello goodbye'],['🤚','raised hand'],['✋','hand stop'],['👌','ok hand'],['✌️','peace victory'],['🤞','crossed fingers luck'],
    ['🤟','love you gesture'],['🤘','rock on'],['👍','thumbs up yes'],['👎','thumbs down no'],['👏','clap applause'],['🙌','raising hands celebrate'],
    ['👐','open hands'],['🤲','palms up together'],['🙏','pray thanks please gratitude'],['💪','strong muscle'],['🤝','handshake'],['🫂','hug people'],
    ['💃','dancing woman'],['🕺','dancing man'],['🧙','mage wizard witch wytch'],['🧚','fairy'],['🧘','meditation yoga'],['🥁','drum drumming'],
  ] },
  { cat: 'Nature', icon: '🌿', items: [
    ['🌿','herb leaf nature'],['🌱','seedling sprout'],['🌳','tree'],['🌲','evergreen tree'],['🍀','clover luck'],['🌸','cherry blossom flower'],
    ['🌺','hibiscus flower'],['🌻','sunflower'],['🌹','rose'],['🌷','tulip'],['🌼','blossom flower'],['💐','bouquet flowers'],
    ['🍂','fallen leaves autumn'],['🍁','maple leaf'],['🍄','mushroom'],['🌙','crescent moon'],['🌚','new moon face'],['🌕','full moon'],
    ['🌛','first quarter moon face'],['🌜','last quarter moon face'],['☀️','sun'],['⭐','star'],['🌟','glowing star'],['✨','sparkles magic'],
    ['🌈','rainbow'],['🔥','fire'],['💧','droplet water'],['🌊','wave ocean'],['❄️','snowflake winter'],['🕯️','candle'],
  ] },
  { cat: 'Symbols', icon: '💜', items: [
    ['💜','purple heart'],['❤️','red heart love'],['🧡','orange heart'],['💛','yellow heart'],['💚','green heart'],['💙','blue heart'],
    ['🖤','black heart'],['🤍','white heart'],['💖','sparkling heart'],['💕','two hearts'],['💫','dizzy star'],['☯️','yin yang balance'],
    ['☮️','peace'],['🕉️','om'],['🔮','crystal ball fortune'],['🧿','evil eye nazar'],['🔔','bell'],['🎶','music notes'],
    ['🎵','music note'],['🎉','party popper celebration'],['🎊','confetti ball'],['🎁','gift present'],['🗝️','old key'],['🔑','key'],
    ['⛪','church'],['🏠','house home'],['☕','coffee tea cup'],['🍵','tea'],['🍰','cake slice'],['📖','open book'],
  ] },
  { cat: 'Food & fun', icon: '🍵', items: [
    ['🍎','apple'],['🍓','strawberry'],['🫐','blueberries'],['🍇','grapes'],['🍯','honey pot'],['🥖','baguette bread'],
    ['🍲','stew pot'],['🥗','salad'],['🍪','cookie'],['🧁','cupcake'],['🎃','jack o lantern pumpkin samhain'],['🎄','christmas tree yule'],
    ['🥚','egg ostara'],['🐈‍⬛','black cat'],['🦉','owl'],['🕷️','spider'],['🕸️','spider web'],['🦋','butterfly'],
    ['🐦‍⬛','crow raven'],['🐺','wolf'],['🦌','deer'],['🐾','paw prints'],['🎨','art palette'],['📚','books'],
  ] },
]

export default function ChatComposer({ channelId, channelName, maxLen, action, isMinor = false }: { channelId: string; channelName: string; maxLen: number; action: (formData: FormData) => void | Promise<void>; isMinor?: boolean }) {
  const formRef = useRef<HTMLFormElement>(null)
  const ta = useRef<HTMLTextAreaElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState(0)
  const [q, setQ] = useState('')
  const [warningReasons, setWarningReasons] = useState<string[] | null>(null)
  const bypassRef = useRef(false)

  useEffect(() => {
    if (!open) return
    search.current?.focus()
    const onDown = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ta.current?.focus() } }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  function insert(e: string) {
    const el = ta.current
    if (!el) return
    const start = el.selectionStart ?? el.value.length
    const end = el.selectionEnd ?? el.value.length
    const next = el.value.slice(0, start) + e + el.value.slice(end)
    if (next.length > maxLen) return
    el.value = next
    const pos = start + e.length
    el.focus()
    el.setSelectionRange(pos, pos)
  }

  const query = q.trim().toLowerCase()
  const shown = query ? EMOJI.flatMap(c => c.items).filter(([, n]) => n.includes(query)) : EMOJI[cat].items

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (!isMinor || bypassRef.current) {
      bypassRef.current = false
      return
    }
    const text = ta.current?.value ?? ''
    const check = checkMinorPostSafety(text)
    if (check.matched) {
      e.preventDefault()
      setWarningReasons(check.reasons)
    }
  }

  return (
    <form ref={formRef} action={action} onSubmit={handleSubmit}>
      <input type="hidden" name="channel" value={channelId} />
      <div ref={wrap} style={{ position: 'relative' }}>
        <textarea ref={ta} name="body" required maxLength={maxLen} rows={3} onChange={() => { if (warningReasons) setWarningReasons(null) }} placeholder={'Say something to #' + channelName} aria-label={'Message to #' + channelName} style={{ ...input, resize: 'vertical' }} />
        <button type="button" aria-label="Add emoji" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(o => !o)}
          style={{ position: 'absolute', right: 8, top: 8, background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '4px 7px' }}>🙂</button>
        {open && (
          <div role="dialog" aria-label="Emoji picker" style={{ position: 'absolute', right: 0, top: '100%', zIndex: 20, width: 'min(320px, 92vw)', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 10, boxShadow: '0 8px 24px rgba(0,0,0,.45)' }}>
            <input ref={search} type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search emoji" aria-label="Search emoji" style={{ width: '100%', marginBottom: 8 }} />
            {!query && (
              <div role="tablist" aria-label="Emoji categories" style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                {EMOJI.map((c, i) => (
                  <button key={c.cat} type="button" role="tab" aria-selected={i === cat} aria-label={c.cat} title={c.cat} onClick={() => setCat(i)}
                    style={{ flex: 1, background: i === cat ? 'var(--raised)' : 'transparent', border: '1px solid ' + (i === cat ? 'var(--accent)' : 'var(--line)'), borderRadius: 6, cursor: 'pointer', fontSize: 18, padding: '3px 0' }}>{c.icon}</button>
                ))}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(40px, 1fr))', gap: 2, maxHeight: 220, overflowY: 'auto' }}>
              {shown.map(([e, n], i) => (
                <button key={e + i} type="button" aria-label={n} title={n} onClick={() => insert(e)}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 22, padding: '5px 0', borderRadius: 6, lineHeight: 1.2 }}>{e}</button>
              ))}
              {shown.length === 0 && <p style={{ gridColumn: '1 / -1', color: 'var(--muted)', fontSize: 14, margin: 4 }}>No emoji match “{q}”.</p>}
            </div>
          </div>
        )}
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>Up to {maxLen} characters. Please be kind and keep other people’s private details to yourself. Gussy and Grymm may remove messages that don’t follow these guidelines.</p>
      {warningReasons ? (
        <MinorSafetyWarning
          reasons={warningReasons}
          onChangeIt={() => {
            setWarningReasons(null)
            ta.current?.focus()
          }}
          onPostAnyway={() => {
            setWarningReasons(null)
            bypassRef.current = true
            formRef.current?.requestSubmit()
          }}
        />
      ) : (
        <button type="submit" style={btn}>Post</button>
      )}
    </form>
  )
}
