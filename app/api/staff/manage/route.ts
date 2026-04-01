import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireOwner } from '@/lib/staffAuth'
import bcrypt from 'bcryptjs'

export async function GET(request: NextRequest) {
  const auth = await requireOwner(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const statusFilter = searchParams.get('status')
    const roleFilter = searchParams.get('role')

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}
    if (statusFilter && statusFilter !== 'all') where.status = statusFilter
    if (roleFilter && roleFilter !== 'all') where.role = roleFilter

    // Fetch users
    const [usersRaw, totalCount] = await Promise.all([
      prisma.staff.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          can_be_assigned: true,
          is_stakeholder: true,
          stakeholder_pct: true,
          last_login_at: true,
          created_at: true,
          updated_at: true
        }
      }),
      prisma.staff.count({ where })
    ])
    
    // Map to camelCase for frontend compatibility
    const users = usersRaw.map(u => ({
      ...u,
      lastLoginAt: u.last_login_at,
      createdAt: u.created_at,
      updatedAt: u.updated_at
    }))

    return NextResponse.json({
      success: true,
      users,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: skip + users.length < totalCount
      }
    })
  } catch (error) {
    console.error('Error fetching staff:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch staff' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireOwner(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { name, email, password, role, status, is_stakeholder, stakeholder_pct } = await request.json()

    // Validation
    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, error: 'Name, email, and password are required' },
        { status: 400 }
      )
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 8 characters' },
        { status: 400 }
      )
    }

    // Check if email already exists
    const existingStaff = await prisma.staff.findUnique({
      where: { email }
    })

    if (existingStaff) {
      return NextResponse.json(
        { success: false, error: 'Email already exists' },
        { status: 400 }
      )
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create staff
    const newStaffRaw = await prisma.staff.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: role || 'agent',
        status: status || 'active',
        is_stakeholder: !!is_stakeholder,
        stakeholder_pct: typeof stakeholder_pct === 'number' ? stakeholder_pct : 0,
        updated_at: new Date()
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        is_stakeholder: true,
        stakeholder_pct: true,
        created_at: true
      }
    })
    
    const newStaff = {
      ...newStaffRaw,
      createdAt: newStaffRaw.created_at
    }

    return NextResponse.json({
      success: true,
      user: newStaff
    })
  } catch (error) {
    console.error('Error creating staff:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create staff member' },
      { status: 500 }
    )
  }
}

