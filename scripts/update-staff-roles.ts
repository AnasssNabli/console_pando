import prisma from '../lib/prisma'

async function updateStaffRoles() {
  console.log('🔄 Updating staff roles...')

  try {
    // Update all existing staff to admin role
    const result = await prisma.staff.updateMany({
      data: {
        role: 'admin'
      }
    })

    console.log(`✅ Updated ${result.count} staff members to admin role`)
    
    // Display all staff
    const allStaff = await prisma.staff.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true
      }
    })

    console.log('\n📋 Current staff members:')
    allStaff.forEach(staff => {
      console.log(`   • ${staff.name} (${staff.email}) - Role: ${staff.role}, Status: ${staff.status}`)
    })

  } catch (error) {
    console.error('❌ Error updating staff roles:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

updateStaffRoles()
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })

