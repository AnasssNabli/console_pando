import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL || "postgresql://postgres.msspifbxkrrfebgjiwdz:Windows%40%40%4000--A@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
    }
  }
})

const staffMembers = [
  { email: 'saad@qunvert.com', name: 'Saad' },
  { email: 'anas@qunvert.com', name: 'Anas' },
  { email: 'oussama@qunvert.com', name: 'Oussama' },
]

async function main() {
  try {
    // Hash password (same as main admin)
    const hashedPassword = await bcrypt.hash('Qunvert@@-', 10)
    
    for (const staff of staffMembers) {
      await prisma.$executeRaw`
        INSERT INTO staff (id, email, name, password, role, status, created_at, updated_at)
        VALUES (
          gen_random_uuid()::text,
          ${staff.email},
          ${staff.name},
          ${hashedPassword},
          'admin',
          'active',
          NOW(),
          NOW()
        )
        ON CONFLICT (email) DO UPDATE
        SET name = EXCLUDED.name,
            password = EXCLUDED.password,
            role = EXCLUDED.role,
            status = EXCLUDED.status,
            updated_at = NOW()
      `
      console.log(`✅ Created: ${staff.name} (${staff.email})`)
    }
    
    console.log('\n🎉 All staff accounts created successfully!')
    console.log('Password for all: Qunvert@@-')
    console.log('Role: admin')
  } catch (error) {
    console.error('❌ Error creating staff accounts:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()


