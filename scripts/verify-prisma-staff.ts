import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  try {
    // Try to access the staff model
    const count = await prisma.staff.count()
    console.log('✅ Prisma client recognizes staff model!')
    console.log(`Current staff count: ${count}`)
    
    // Try to list all staff
    const allStaff = await prisma.staff.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true
      }
    })
    
    if (allStaff.length > 0) {
      console.log('\n📋 Existing staff accounts:')
      allStaff.forEach((staff, index) => {
        console.log(`${index + 1}. ${staff.name} (${staff.email}) - ${staff.role} - ${staff.status}`)
      })
    } else {
      console.log('\n⚠️  No staff accounts found. You can create one using:')
      console.log('   npx tsx scripts/create-staff-direct.ts')
    }
  } catch (error: any) {
    if (error.message?.includes('staff')) {
      console.error('❌ Prisma client does NOT recognize staff model!')
      console.error('   Error:', error.message)
      console.error('\n💡 Solution: Run "npx prisma generate" and restart the dev server')
    } else {
      console.error('❌ Error:', error.message)
    }
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()


