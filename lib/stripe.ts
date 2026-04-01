import Stripe from 'stripe'

// Initialize Stripe client singleton
let stripeInstance: Stripe | null = null

export function getStripeClient(): Stripe {
  if (stripeInstance) {
    return stripeInstance
  }

  const secretKey = process.env.STRIPE_SECRET_KEY

  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY environment variable is not set')
  }

  stripeInstance = new Stripe(secretKey, {
    apiVersion: '2026-02-25.clover',
  })

  return stripeInstance
}

// Export default instance getter
export default getStripeClient

