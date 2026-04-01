// Define Locale type locally to avoid circular imports
export type Locale = 'en' | 'fr' | 'es' | 'it' | 'nl'

// Import all translation files
import en from '@/messages/en.json'
import fr from '@/messages/fr.json'
import es from '@/messages/es.json'
import it from '@/messages/it.json'
import nl from '@/messages/nl.json'

type Messages = typeof en

const messages: Record<Locale, Messages> = {
  en,
  fr,
  es,
  it,
  nl,
}

export function getMessages(locale: Locale): Messages {
  return messages[locale] || messages.en
}

// Get nested value from object by path (e.g., 'nav.dashboard')
function getNestedValue(obj: any, path: string): string {
  const keys = path.split('.')
  let value = obj
  
  for (const key of keys) {
    if (value && typeof value === 'object' && key in value) {
      value = value[key]
    } else {
      return path // Return path if translation not found
    }
  }
  
  return typeof value === 'string' ? value : path
}

export function translate(locale: Locale, key: string, params?: Record<string, string | number>): string {
  const msgs = getMessages(locale)
  let text = getNestedValue(msgs, key)
  
  // Replace parameters like {name} with actual values
  if (params) {
    Object.entries(params).forEach(([param, value]) => {
      text = text.replace(new RegExp(`\\{${param}\\}`, 'g'), String(value))
    })
  }
  
  return text
}

export default messages


