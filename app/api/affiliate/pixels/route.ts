import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { randomUUID } from 'crypto'

// Valid platforms
const VALID_PLATFORMS = ['facebook', 'tiktok', 'google']

// GET - Fetch all pixels for the authenticated affiliate
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const pixels = await prisma.pixels.findMany({
      where: { affiliateId: auth.affiliate.id },
      orderBy: { platform: 'asc' }
    })

    // Return structured response with all platforms
    const pixelMap: Record<string, any> = {}
    
    for (const platform of VALID_PLATFORMS) {
      const pixel = pixels.find(p => p.platform === platform)
      pixelMap[platform] = pixel ? {
        id: pixel.id,
        pixelId: pixel.pixelId,
        name: pixel.name,
        isEnabled: pixel.isEnabled,
        purchaseEvent: pixel.purchaseEvent,
        checkoutEvent: pixel.checkoutEvent,
        createdAt: pixel.createdAt,
        updatedAt: pixel.updatedAt
      } : null
    }

    return NextResponse.json({
      success: true,
      pixels: pixelMap
    })
  } catch (error) {
    console.error('Get pixels error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create or update a pixel
export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { platform, pixelId, isEnabled, name, purchaseEvent, checkoutEvent } = body

    // Validate platform
    if (!platform || !VALID_PLATFORMS.includes(platform)) {
      return NextResponse.json(
        { error: `Invalid platform. Must be one of: ${VALID_PLATFORMS.join(', ')}` },
        { status: 400 }
      )
    }

    // Validate pixelId
    if (!pixelId || typeof pixelId !== 'string' || pixelId.trim() === '') {
      return NextResponse.json(
        { error: 'Pixel ID is required' },
        { status: 400 }
      )
    }

    // Check if pixel exists
    const existingPixel = await prisma.pixels.findUnique({
      where: {
        affiliateId_platform: {
          affiliateId: auth.affiliate.id,
          platform
        }
      }
    })

    let pixel
    if (existingPixel) {
      // Update existing pixel
      pixel = await prisma.pixels.update({
        where: { id: existingPixel.id },
        data: {
          pixelId: pixelId.trim(),
          isEnabled: isEnabled !== false,
          name: name || null,
          purchaseEvent: purchaseEvent || null,
          checkoutEvent: checkoutEvent || null,
          updatedAt: new Date()
        }
      })
    } else {
      // Create new pixel
      pixel = await prisma.pixels.create({
        data: {
          id: randomUUID(),
          affiliateId: auth.affiliate.id,
          platform,
          pixelId: pixelId.trim(),
          isEnabled: isEnabled !== false,
          name: name || null,
          purchaseEvent: purchaseEvent || null,
          checkoutEvent: checkoutEvent || null,
          updatedAt: new Date()
        }
      })
    }

    return NextResponse.json({
      success: true,
      message: `${platform} pixel saved successfully`,
      pixel: {
        id: pixel.id,
        platform: pixel.platform,
        pixelId: pixel.pixelId,
        name: pixel.name,
        isEnabled: pixel.isEnabled
      }
    })
  } catch (error) {
    console.error('Save pixel error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE - Remove a pixel
export async function DELETE(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const platform = searchParams.get('platform')

    if (!platform || !VALID_PLATFORMS.includes(platform)) {
      return NextResponse.json(
        { error: `Invalid platform. Must be one of: ${VALID_PLATFORMS.join(', ')}` },
        { status: 400 }
      )
    }

    // Delete the pixel
    await prisma.pixels.deleteMany({
      where: {
        affiliateId: auth.affiliate.id,
        platform
      }
    })

    return NextResponse.json({
      success: true,
      message: `${platform} pixel removed successfully`
    })
  } catch (error) {
    console.error('Delete pixel error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PATCH - Toggle pixel enabled/disabled
export async function PATCH(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { platform, isEnabled } = body

    if (!platform || !VALID_PLATFORMS.includes(platform)) {
      return NextResponse.json(
        { error: `Invalid platform. Must be one of: ${VALID_PLATFORMS.join(', ')}` },
        { status: 400 }
      )
    }

    if (typeof isEnabled !== 'boolean') {
      return NextResponse.json(
        { error: 'isEnabled must be a boolean' },
        { status: 400 }
      )
    }

    // Update pixel status
    const pixel = await prisma.pixels.updateMany({
      where: {
        affiliateId: auth.affiliate.id,
        platform
      },
      data: { 
        isEnabled,
        updatedAt: new Date()
      }
    })

    if (pixel.count === 0) {
      return NextResponse.json(
        { error: `No ${platform} pixel found to update` },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: `${platform} pixel ${isEnabled ? 'enabled' : 'disabled'} successfully`
    })
  } catch (error) {
    console.error('Toggle pixel error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
