import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL || "postgresql://postgres.msspifbxkrrfebgjiwdz:Windows%40%40%4000--A@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
    }
  }
})

async function main() {
  try {
    // Hash password
    const hashedPassword = await bcrypt.hash('Qunvert@@-', 10)
    
    // Use raw SQL to create staff user
    await prisma.$executeRaw`
      INSERT INTO staff (id, email, name, password, role, status, created_at, updated_at)
      VALUES (
        gen_random_uuid()::text,
        'admin@qunvert.com',
        'Achraf',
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
    
    console.log('✅ Staff account created successfully!')
    console.log('Email: admin@qunvert.com')
    console.log('Password: Qunvert@@-')
    console.log('Role: admin')
  } catch (error) {
    console.error('❌ Error creating staff account:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()


