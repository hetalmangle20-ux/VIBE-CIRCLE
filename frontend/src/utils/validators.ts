export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._]{3,24}$/.test(username.trim())
}

export function isStrongPassword(password: string): boolean {
  return password.length >= 8
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]+/g)
  if (!matches) return []
  return Array.from(new Set(matches.map((tag) => tag.slice(1).toLowerCase())))
}
