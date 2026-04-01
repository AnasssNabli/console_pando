import prisma from './prisma'

interface LogActivityParams {
  staffId: string
  staffName: string
  staffEmail: string
  action: string
  resource: string
  resourceId?: string
  details?: Record<string, any>
  ipAddress?: string
  userAgent?: string
}

export async function logActivity({
  staffId,
  staffName,
  staffEmail,
  action,
  resource,
  resourceId,
  details,
  ipAddress,
  userAgent
}: LogActivityParams) {
  try {
    await prisma.activity_logs.create({
      data: {
        id: crypto.randomUUID(),
        staff_id: staffId,
        staff_name: staffName,
        staff_email: staffEmail,
        action,
        resource,
        resource_id: resourceId,
        details,
        ip_address: ipAddress,
        user_agent: userAgent
      }
    })
  } catch (error) {
    console.error('Failed to log activity:', error)
    // Don't throw - logging should not break the main operation
  }
}

// Helper to extract IP and user agent from request
export function getRequestMetadata(request: Request) {
  const ipAddress = request.headers.get('x-forwarded-for') || 
                    request.headers.get('x-real-ip') || 
                    'unknown'
  const userAgent = request.headers.get('user-agent') || 'unknown'
  
  return { ipAddress, userAgent }
}

