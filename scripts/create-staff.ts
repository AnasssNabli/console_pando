/**
 * Script to create a staff account
 * Usage: npx tsx scripts/create-staff.ts
 */

import bcrypt from 'bcryptjs'
import readline from 'readline'
import prisma from '../lib/prisma'

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
})

function question(query: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(query, resolve)
  })
}

async function createStaff() {
  try {
    console.log('\n🔐 Create Staff Account\n')

    const email = await question('Email: ')
    const name = await question('Name: ')
    const password = await question('Password: ')
    const role = await question('Role (admin/support/manager) [admin]: ') || 'admin'

    if (!email || !name || !password) {
      console.error('❌ Email, name, and password are required')
      process.exit(1)
    }

    // Check if staff already exists
    const existing = await prisma.staff.findUnique({
      where: { email: email.toLowerCase() }
    })

    if (existing) {
      console.error(`❌ Staff with email ${email} already exists`)
      process.exit(1)
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create staff
    const staff = await prisma.staff.create({
      data: {
        email: email.toLowerCase(),
        name,
        password: hashedPassword,
        role,
        status: 'active'
      }
    })

    console.log('\n✅ Staff account created successfully!')
    console.log(`ID: ${staff.id}`)
    console.log(`Email: ${staff.email}`)
    console.log(`Name: ${staff.name}`)
    console.log(`Role: ${staff.role}`)
    console.log('\n')
  } catch (error) {
    console.error('❌ Error creating staff:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
    rl.close()
  }
}

createStaff()

