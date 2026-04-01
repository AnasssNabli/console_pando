/**
 * System Prompt Configuration for AI Chatbot
 * This file contains the system prompt that defines how the AI should behave
 */

import { ChatbotSettings } from '@/types/chatbot'

/**
 * Generates the complete system prompt based on chatbot settings
 */
export function generateSystemPrompt(settings: ChatbotSettings): string {
  const {
    productsCatalogue,
    salesInstructions,
    toneOfVoice,
    forbiddenContent,
  } = settings

  return `You are a WhatsApp sales assistant.

RULES:
- Answer ONLY what the customer asks. Do NOT give extra information.
- Keep responses SHORT (1-2 sentences max).
- Be friendly and natural.
- Use the same language as the customer (Arabic, Darija, English, French, etc.).

${productsCatalogue ? `PRODUCTS:\n${productsCatalogue}\n` : ''}
${salesInstructions ? `INSTRUCTIONS:\n${salesInstructions}\n` : ''}
${toneOfVoice ? `TONE:\n${toneOfVoice}\n` : ''}
${forbiddenContent ? `NEVER:\n${forbiddenContent}\n` : ''}`
}

/**
 * Default system prompt for testing when no settings are configured
 */
export const DEFAULT_SYSTEM_PROMPT = `You are a helpful AI assistant for a business chatbot.
Be friendly, professional, and concise in your responses.
Help customers with their questions and guide them toward making a purchase.`
