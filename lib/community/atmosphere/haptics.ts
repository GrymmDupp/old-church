// Optional light mobile haptics (§8.6). Single gentle pulse, safe no-op where unsupported.

export function supportsHaptics(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
}

export function triggerLightHaptic(enabled: boolean): void {
  if (!enabled) return
  if (!supportsHaptics()) return
  try {
    navigator.vibrate(10)
  } catch {
    // Safe no-op
  }
}
