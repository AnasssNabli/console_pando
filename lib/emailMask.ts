/**
 * Mask email address for privacy
 * Example: achraf-d-ktami@hotmail.fr -> ach*******@*****.fr
 */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '-'

  try {
    const [localPart, domain] = email.split('@')
    if (!localPart || !domain) return email

    // Mask local part (keep first 3 characters)
    const visibleLocal = localPart.substring(0, Math.min(3, localPart.length))
    const maskedLocal = visibleLocal + '*'.repeat(Math.max(7, localPart.length - 3))

    // Mask domain (keep extension)
    const domainParts = domain.split('.')
    if (domainParts.length < 2) return email

    const extension = domainParts[domainParts.length - 1]
    const maskedDomain = '*****.' + extension

    return `${maskedLocal}@${maskedDomain}`
  } catch (error) {
    return email
  }
}


