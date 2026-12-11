/* How strong is a password? 0–4 with a plain-word label (pure, testable). */
export function passwordStrength(pw = '') {
  if (!pw) return { score: 0, label: '' }
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw)) s++
  const score = Math.min(4, s)
  return { score, label: ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][score] }
}
