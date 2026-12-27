'use client'

import { useState } from 'react'
import { PLANNER_2027_DATA } from '@/lib/planner-2027/data'
import type { PlannerLetter } from '@/lib/planner-2027/types'
import { WaxSealEmblem } from './PlannerArtwork'

export default function LetterToSelfView({
  letter,
  onSaved,
}: {
  letter: PlannerLetter
  onSaved: (next: PlannerLetter) => void
}) {
  const [title, setTitle] = useState(letter.title)
  const [body, setBody] = useState(letter.body)
  const [reflectionBody, setReflectionBody] = useState(letter.reflectionBody)
  const [confirmUnseal, setConfirmUnseal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const todayDetroit = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Detroit' })
  const pastUnlockDate = todayDetroit >= letter.unlockDate
  const isSealedLocked = Boolean(letter.sealedAt) && !letter.reopenedAt && !pastUnlockDate

  async function submit(action: 'save' | 'seal' | 'unseal') {
    setSaving(true)
    setError(null)
    setStatus(null)
    try {
      const res = await fetch('/api/community/planner-2027/letter', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title, body, reflectionBody, action }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        setError(json?.message ?? 'Could not save your letter.')
        return
      }
      onSaved(json.letter)
      setTitle(json.letter.title)
      setBody(json.letter.body)
      setReflectionBody(json.letter.reflectionBody)
      setConfirmUnseal(false)
      if (action === 'seal') setStatus('Sealed with Hearth Copper wax until Day 366 (Jan 1, 2028).')
      else if (action === 'unseal') setStatus('Your letter is unsealed. Take your time reading it.')
      else setStatus('Saved privately to your account.')
    } catch {
      setError('Network error while saving. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div
        style={{
          background:
            'radial-gradient(ellipse at 85% 20%, rgba(143, 91, 82, 0.28), transparent 55%), rgba(38, 17, 48, 0.86)',
          border: '1px solid rgba(212, 164, 150, 0.34)',
          borderRadius: 18,
          padding: 24,
          position: 'relative',
          overflow: 'hidden',
        }}
      >

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={PLANNER_2027_DATA.assets.borders?.cornerTopLeft}
            alt=""
            aria-hidden="true"
            style={{ position: 'absolute', top: 0, left: 0, width: 112, height: 'auto', opacity: 0.2, pointerEvents: 'none', userSelect: 'none' }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={PLANNER_2027_DATA.assets.borders?.cornerBottomRight}
            alt=""
            aria-hidden="true"
            style={{ position: 'absolute', bottom: 0, right: 0, width: 116, height: 'auto', opacity: 0.2, pointerEvents: 'none', userSelect: 'none' }}
          />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, position: 'relative' }}>
          <div style={{ flex: '1 1 280px' }}>
            <div style={{ fontSize: 12, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#d4a496' }}>
              Day 1 → Day 366 Keepsake
            </div>
            <h2 style={{ margin: '4px 0 4px', fontSize: 28, color: '#fcf4f3' }}>Letter to My Future Self</h2>
            {PLANNER_2027_DATA.assets.divider && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={PLANNER_2027_DATA.assets.divider}
                alt=""
                aria-hidden="true"
                style={{ width: 150, height: 'auto', opacity: 0.42, margin: '2px 0 6px', display: 'block', pointerEvents: 'none' }}
              />
            )}
            <p style={{ margin: 0, color: '#cbbdd0', fontSize: 14 }}>
              Write on January 1, 2027 (or whenever your year begins), seal it beneath a Hearth Copper wax seal, and revisit your words on Day 366 (January 1, 2028).
            </p>
          </div>
          <WaxSealEmblem size={76} imagePath={PLANNER_2027_DATA.assets.waxSeal} />
        </div>

        {isSealedLocked ? (
          <div
            style={{
              textAlign: 'center',
              padding: '32px 20px',
              borderRadius: 14,
              background: 'rgba(19, 6, 24, 0.55)',
              border: '1px dashed rgba(212, 164, 150, 0.48)',
              display: 'grid',
              justifyItems: 'center',
              gap: 12,
            }}
          >
            <WaxSealEmblem size={96} imagePath={PLANNER_2027_DATA.assets.waxSeal} />
            <div style={{ fontSize: 20, color: '#fcf4f3' }}>
              {letter.title ? '“' + letter.title + '”' : 'Your 2027 Letter Is Sealed'}
            </div>
            <p style={{ margin: 0, maxWidth: 440, color: '#cbbdd0', fontSize: 14 }}>
              Sealed on{' '}
              {new Date(letter.sealedAt!).toLocaleDateString('en-US', {
                timeZone: 'America/Detroit',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
              . Safely tucked away until <strong>January 1, 2028 (Day 366)</strong>.
            </p>

            {!confirmUnseal ? (
              <button
                type="button"
                onClick={() => setConfirmUnseal(true)}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(212, 164, 150, 0.4)',
                  color: '#d4a496',
                  borderRadius: 10,
                  padding: '7px 14px',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  cursor: 'pointer',
                  marginTop: 4,
                }}
              >
                Unseal Early
              </button>
            ) : (
              <div
                style={{
                  marginTop: 6,
                  padding: 14,
                  borderRadius: 12,
                  background: 'rgba(54, 32, 62, 0.85)',
                  border: '1px solid rgba(212, 164, 150, 0.45)',
                  display: 'grid',
                  gap: 10,
                  maxWidth: 380,
                }}
              >
                <div style={{ fontSize: 13, color: '#fcf4f3' }}>
                  Break the wax seal before Day 366? You can always seal it again after reading or updating.
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submit('unseal')}
                    style={{
                      background: '#8f5b52',
                      color: '#fcf4f3',
                      border: '1px solid rgba(212, 164, 150, 0.5)',
                      borderRadius: 10,
                      padding: '7px 14px',
                      fontFamily: 'inherit',
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    Yes, Unseal Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmUnseal(false)}
                    style={{
                      background: 'transparent',
                      color: '#cbbdd0',
                      border: '1px solid rgba(212, 164, 150, 0.25)',
                      borderRadius: 10,
                      padding: '7px 14px',
                      fontFamily: 'inherit',
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    Keep Sealed
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#d4a496', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
                Letter Title
              </label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Dear Future Me, on the first morning of 2027..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(212, 164, 150, 0.3)',
                  background: 'rgba(19, 6, 24, 0.6)',
                  color: '#fcf4f3',
                  fontFamily: 'inherit',
                  fontSize: 15,
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#d4a496', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
                Your Letter
              </label>
              <textarea
                value={body}
                onChange={e => setBody(e.target.value)}
                rows={10}
                placeholder="What are you hoping to tend, learn, release, and celebrate across the turning wheel of 2027?"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: '1px solid rgba(212, 164, 150, 0.3)',
                  background: 'rgba(19, 6, 24, 0.6)',
                  color: '#fcf4f3',
                  fontFamily: 'inherit',
                  fontSize: 15,
                  lineHeight: 1.65,
                  resize: 'vertical',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <button
                type="button"
                disabled={saving}
                onClick={() => submit('save')}
                style={{
                  background: 'rgba(54, 32, 62, 0.9)',
                  color: '#fcf4f3',
                  border: '1px solid rgba(212, 164, 150, 0.42)',
                  borderRadius: 10,
                  padding: '9px 16px',
                  fontFamily: 'inherit',
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => submit('seal')}
                style={{
                  background: '#8f5b52',
                  color: '#fcf4f3',
                  border: '1px solid rgba(212, 164, 150, 0.6)',
                  borderRadius: 10,
                  padding: '9px 18px',
                  fontFamily: 'inherit',
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                Seal with Wax Until Day 366
              </button>
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          background: 'rgba(38, 17, 48, 0.84)',
          border: '1px solid rgba(212, 164, 150, 0.28)',
          borderRadius: 16,
          padding: 20,
          display: 'grid',
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#d4a496' }}>
            Day 366 • January 1, 2028
          </div>
          <h3 style={{ margin: '4px 0 4px', fontSize: 22, color: '#fcf4f3' }}>Reflection Upon Reopening</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0' }}>
            Answer back to your Day 1 self — what bloomed unexpectedly, what softened, and what you are carrying into 2028.
          </p>
        </div>
        <textarea
          value={reflectionBody}
          onChange={e => setReflectionBody(e.target.value)}
          rows={5}
          placeholder="Dear Day 1 Me..."
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid rgba(212, 164, 150, 0.28)',
            background: 'rgba(19, 6, 24, 0.6)',
            color: '#fcf4f3',
            fontFamily: 'inherit',
            fontSize: 14,
            lineHeight: 1.6,
            resize: 'vertical',
          }}
        />
        <div>
          <button
            type="button"
            disabled={saving}
            onClick={() => submit('save')}
            style={{
              background: '#8f5b52',
              color: '#fcf4f3',
              border: '1px solid rgba(212, 164, 150, 0.45)',
              borderRadius: 10,
              padding: '8px 16px',
              fontFamily: 'inherit',
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            {saving ? 'Saving...' : 'Save Reflection'}
          </button>
        </div>
      </div>

      {status && <div style={{ fontSize: 13, color: '#d4a496' }}>{status}</div>}
      {error && <div style={{ fontSize: 13, color: '#f0a3a3' }}>{error}</div>}
    </div>
  )
}
