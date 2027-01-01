import { createClient } from '../supabase'

// Shared self sign-up logic for /signup: used by the plain signup form and by the
// Arrival knock-to-enter scene. Same validation, same messages, same redirect.
// Nothing here stores or logs the password.

export type SignupNotice = { kind: 'ok' | 'error' | 'info'; text: string; action?: { href: string; label: string } }

export type SignupOutcome = {
  notice: SignupNotice
  /** True once the account was created and a confirmation email was sent (form is replaced by the notice). */
  done: boolean
  /** Set when email confirmation is off and the new member is signed in: go to /auth/continue or /waiting-for-guardian. */
  redirectTo?: string
}

export type SignupInput = {
  name: string
  craftName: string
  email: string
  password: string
  confirm: string
  birthDate: string
  guardianEmail?: string
}

export function computeAgeFromBirthDate(birthDate: string): number | null {
  const clean = (birthDate ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null
  const [y, m, d] = clean.split('-').map(Number)
  if (!y || !m || !d || y < 1900) return null
  const now = new Date()
  const todayY = now.getFullYear()
  const todayM = now.getMonth() + 1
  const todayD = now.getDate()
  if (y > todayY || (y === todayY && (m > todayM || (m === todayM && d > todayD)))) return null
  let age = todayY - y
  if (todayM < m || (todayM === m && todayD < d)) age--
  return age
}

function friendly(msg: string): SignupNotice {
  const m = msg.toLowerCase()
  if (m.includes('already registered') || m.includes('already been registered'))
    return { kind: 'info', text: 'We already have an account for this email address.', action: { href: '/login', label: 'Sign in instead' } }
  if (m.includes('under 14'))
    return { kind: 'info', text: 'Members under 14 cannot create an account on their own. Please have a parent or guardian create an adult account and guide your Witchling Guild journey together.' }
  if (m.includes('password')) return { kind: 'error', text: 'Please choose a stronger password (at least 8 characters).' }
  if (m.includes('invalid') && m.includes('email')) return { kind: 'error', text: 'That email address doesn’t look right. Please check it.' }
  if (m.includes('rate limit') || m.includes('too many')) return { kind: 'error', text: 'Too many attempts right now. Please wait a few minutes and try again.' }
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return { kind: 'error', text: 'New community accounts are paused right now. Please contact the church.' }
  return { kind: 'error', text: msg }
}

export async function createCommunityAccount(input: SignupInput): Promise<SignupOutcome> {
  const cleanEmail = input.email.trim().toLowerCase()
  const cleanName = input.name.trim().replace(/\s+/g, ' ').slice(0, 80)
  const cleanCraft = input.craftName.trim().replace(/^@+/, '')
  const cleanBirthDate = (input.birthDate ?? '').trim()
  const cleanGuardianEmail = (input.guardianEmail ?? '').trim().toLowerCase()
  const { password, confirm } = input

  const age = computeAgeFromBirthDate(cleanBirthDate)
  if (age === null) {
    return { done: false, notice: { kind: 'error', text: 'Please enter your date of birth so we can keep youth spaces safe.' } }
  }
  if (age < 14) {
    return {
      done: false,
      notice: {
        kind: 'info',
        text: 'Members under 14 cannot create an account on their own. Please have a parent or guardian create an adult account and guide your Witchling Guild journey together.',
      },
    }
  }
  const isTeen = age < 18
  if (isTeen) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanGuardianEmail)) {
      return { done: false, notice: { kind: 'error', text: 'Because you are under 18, please enter a valid parent or guardian email address.' } }
    }
    if (cleanGuardianEmail === cleanEmail) {
      return { done: false, notice: { kind: 'error', text: 'Please enter your parent or guardian’s own email address, not your own.' } }
    }
  }

  if (cleanCraft && !/^[a-zA-Z0-9._-]{3,30}$/.test(cleanCraft)) return { done: false, notice: { kind: 'error', text: 'Please choose a craft name with 3 to 30 characters. You can use letters, numbers, dots, underscores, and dashes.' } }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { done: false, notice: { kind: 'error', text: 'Please enter a valid email address.' } }
  if (password.length < 8) return { done: false, notice: { kind: 'error', text: 'Your password needs at least 8 characters.' } }
  if (password !== confirm) return { done: false, notice: { kind: 'error', text: 'The two passwords don’t match yet. Please check that you’ve typed the same password in both boxes.' } }

  const supabase = createClient()
  if (!supabase) {
    return {
      done: false,
      notice: {
        kind: 'info',
        text: 'We couldn’t create your account right now, so no account was made. You’re welcome to look around the community in the meantime.',
        action: { href: '/community', label: 'Explore the community' },
      },
    }
  }
  try {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          ...(cleanName ? { display_name: cleanName } : {}),
          ...(cleanCraft ? { craft_name: cleanCraft } : {}),
          birth_date: cleanBirthDate,
          ...(isTeen ? { guardian_email: cleanGuardianEmail } : {}),
        },
        emailRedirectTo: window.location.origin + '/auth/confirm',
      },
    })
    if (error) return { done: false, notice: friendly(error.message) }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { done: false, notice: { kind: 'info', text: 'We already have an account for this email address.', action: { href: '/login', label: 'Sign in instead' } } }
    }
    if (data.session) {
      if (isTeen) {
        return {
          done: false,
          redirectTo: '/waiting-for-guardian',
          notice: { kind: 'ok', text: 'Your account is created! Taking you to the guardian waiting page now.' },
        }
      }
      return { done: false, redirectTo: '/auth/continue', notice: { kind: 'ok', text: 'Welcome! Your account is ready. Taking you inside now.' } }
    }
    if (isTeen) {
      return {
        done: true,
        notice: {
          kind: 'ok',
          text: 'Almost there! First, open the confirmation link we sent to ' + cleanEmail + '. Your account will then stay paused until your parent or guardian (' + cleanGuardianEmail + ') confirms it.',
        },
      }
    }
    return { done: true, notice: { kind: 'ok', text: 'Almost there! We sent a confirmation link to ' + cleanEmail + '. Open it to finish creating your community account, then you’ll land in the community.' } }
  } catch {
    return { done: false, notice: { kind: 'error', text: 'Something went wrong. Please check your connection and try again.' } }
  }
}
