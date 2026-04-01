import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'
import prisma from '@/lib/prisma'

export async function POST(request: NextRequest) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    const body = await request.json()
    const { clientId, contactMethod, customerEmail, customerName, customerWhatsapp } = body

    if (!clientId && !customerWhatsapp) {
      return NextResponse.json(
        { error: 'Client ID or customer WhatsApp is required' },
        { status: 400 }
      )
    }

    let resourceId = clientId
    let clientDetails: { name?: string; email?: string; whatsapp?: string } = {
      name: customerName,
      email: customerEmail,
      whatsapp: customerWhatsapp
    }

    if (clientId) {
      const client = await prisma.users.findUnique({
        where: { id: clientId },
        select: {
          id: true,
          email: true,
        }
      })

      if (client) {
        clientDetails = {
          name: customerName || client.email.split('@')[0],
          email: client.email || customerEmail,
          whatsapp: customerWhatsapp
        }
      }
    }

    if (!resourceId) {
      resourceId = `whatsapp:${customerWhatsapp?.replace(/[^0-9]/g, '')}`
    }

    const { ipAddress, userAgent } = getRequestMetadata(request)

    await logActivity({
      staffId: staff.id,
      staffName: staff.name,
      staffEmail: staff.email,
      action: 'whatsapp_contact',
      resource: 'clients',
      resourceId: resourceId,
      details: {
        clientName: clientDetails.name,
        clientEmail: clientDetails.email,
        clientWhatsapp: clientDetails.whatsapp,
        contactMethod: contactMethod || 'unknown'
      },
      ipAddress,
      userAgent
    })

    return NextResponse.json({
      success: true,
      message: 'WhatsApp contact logged successfully',
      resourceId
    })
  } catch (error) {
    console.error('Error logging WhatsApp contact:', error)
    return NextResponse.json(
      { error: 'Failed to log WhatsApp contact' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const contactLogs = await prisma.activity_logs.findMany({
      where: {
        action: 'whatsapp_contact',
        resource: 'clients'
      },
      select: {
        resource_id: true,
        staff_name: true,
        created_at: true
      },
      orderBy: {
        created_at: 'desc'
      }
    })

    const contactedClients: Record<string, { staffName: string; contactedAt: Date }> = {}
    
    for (const log of contactLogs) {
      if (log.resource_id && !contactedClients[log.resource_id]) {
        contactedClients[log.resource_id] = {
          staffName: log.staff_name,
          contactedAt: log.created_at
        }
      }
    }

    return NextResponse.json({
      success: true,
      contactedClients
    })
  } catch (error) {
    console.error('Error fetching contacted clients:', error)
    return NextResponse.json(
      { error: 'Failed to fetch contacted clients' },
      { status: 500 }
    )
  }
}
