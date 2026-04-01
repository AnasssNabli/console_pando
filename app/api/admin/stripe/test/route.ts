import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import { getStripeClient } from '@/lib/stripe'

export async function GET(request: NextRequest) {
  try {
    // Require staff authentication
    const { error, staff } = await requireStaff(request)
    if (error) return error

    console.log('[Stripe Test] Starting test...')
    
    // Check if env var is set
    const hasKey = !!process.env.STRIPE_SECRET_KEY
    console.log('[Stripe Test] STRIPE_SECRET_KEY exists:', hasKey)
    
    let stripe
    try {
      stripe = getStripeClient()
      console.log('[Stripe Test] Stripe client initialized successfully')
    } catch (err: any) {
      console.error('[Stripe Test] Failed to initialize:', err.message)
      return NextResponse.json({
        success: false,
        error: `Stripe client error: ${err.message}`,
        hasKey
      }, { status: 500 })
    }

    // Test API call - get account info
    try {
      const account = await stripe.accounts.retrieve()
      console.log('[Stripe Test] Account retrieved:', account.id)
      
      // Test payouts list (limit 1 to test)
      const payouts = await stripe.payouts.list({ limit: 1 })
      console.log('[Stripe Test] Payouts test:', payouts.data.length, 'found')
      
      // Test charges list (limit 1 to test)
      const charges = await stripe.charges.list({ limit: 1 })
      console.log('[Stripe Test] Charges test:', charges.data.length, 'found')

      return NextResponse.json({
        success: true,
        accountId: account.id,
        payoutsCount: payouts.data.length,
        chargesCount: charges.data.length,
        hasKey,
        message: 'Stripe connection successful'
      })
    } catch (apiErr: any) {
      console.error('[Stripe Test] API error:', apiErr.message)
      return NextResponse.json({
        success: false,
        error: `Stripe API error: ${apiErr.message}`,
        hasKey
      }, { status: 500 })
    }

  } catch (error) {
    console.error('[Stripe Test] Error:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error'
    }, { status: 500 })
  }
}





