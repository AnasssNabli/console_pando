import prisma from '../lib/prisma'

const paymentProviders = [
  {
    id: 'pm_stripe',
    code: 'stripe',
    name: 'Stripe',
    icon: '/images/Payment_methods/Stripe.png',
    type: 'provider',
    isActive: true,
  },
  {
    id: 'pm_redotpay',
    code: 'redotpay',
    name: 'RedotPay',
    icon: '/images/Payment_methods/RedotPay.png',
    type: 'provider',
    isActive: true,
  },
  {
    id: 'pm_binance',
    code: 'binance',
    name: 'Binance',
    icon: '/images/Payment_methods/Binance.png',
    type: 'provider',
    isActive: true,
  },
  {
    id: 'pm_cih',
    code: 'cih_bank',
    name: 'CIH Bank',
    icon: '/images/Payment_methods/CIH.png',
    type: 'provider',
    isActive: true,
  },
  {
    id: 'pm_paypal',
    code: 'paypal',
    name: 'PayPal',
    icon: '/images/Payment_methods/PayPal.png',
    type: 'provider',
    isActive: true,
  },
]

async function main() {
  console.log('Seeding payment method providers...')

  for (const provider of paymentProviders) {
    await prisma.payment_methods.upsert({
      where: { id: provider.id },
      update: {
        code: provider.code,
        name: provider.name,
        icon: provider.icon,
        type: provider.type,
        isActive: provider.isActive,
      },
      create: {
        id: provider.id,
        code: provider.code,
        name: provider.name,
        icon: provider.icon,
        type: provider.type,
        isActive: provider.isActive,
        updatedAt: new Date(),
      },
    })
    console.log(`  ✓ ${provider.name}`)
  }

  console.log('Done!')
}

main()
  .catch((e) => {
    console.error('Error seeding:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })



