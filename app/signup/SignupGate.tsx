'use client'
import { useEffect, useState } from 'react'
import SignupForm from './SignupForm'
import ArrivalKnockScene from '@/components/arrival/ArrivalKnockScene'

// Remembers that this browser has already seen the arrival scene, so returning visitors
// go straight to the plain signup form.
const SEEN_KEY = 'pd_arrival_signup_seen_v1'

export default function SignupGate() {
  // Start with the plain form so the server render and returning visitors never flash the scene.
  const [view, setView] = useState<'form' | 'scene'>('form')

  useEffect(() => {
    let seen = true
    try { seen = localStorage.getItem(SEEN_KEY) === '1' } catch { seen = false }
    if (!seen) {
      setView('scene')
      try { localStorage.setItem(SEEN_KEY, '1') } catch { /* ignore */ }
    }
  }, [])

  if (view === 'scene') return <ArrivalKnockScene onSkip={() => setView('form')} />
  return <SignupForm />
}
