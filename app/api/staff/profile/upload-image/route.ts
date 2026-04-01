import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import prisma from '@/lib/prisma'
import { supabase } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  try {
    // Verify staff authentication
    const auth = await requireStaff(req)
    if (auth.error) {
      console.error('Auth error:', auth.error)
      return auth.error
    }

    console.log('Staff authenticated:', auth.staff!.id)

    const formData = await req.formData()
    const file = formData.get('file') as File

    if (!file) {
      console.error('No file provided in request')
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      )
    }

    console.log('File received:', file.name, file.type, file.size)

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      console.error('Invalid file type:', file.type)
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Only images are allowed.' },
        { status: 400 }
      )
    }

    // Validate file size (max 2MB)
    const maxSize = 2 * 1024 * 1024 // 2MB
    if (file.size > maxSize) {
      console.error('File too large:', file.size)
      return NextResponse.json(
        { success: false, error: 'File size must be less than 2MB' },
        { status: 400 }
      )
    }

    const staffId = auth.staff!.id
    const fileExt = file.name.split('.').pop()
    const fileName = `${staffId}-${Date.now()}.${fileExt}`
    const filePath = `profile-images/${fileName}`

    console.log('Uploading to path:', filePath)

    // Check Supabase configuration
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    
    if (!supabaseUrl || !supabaseKey) {
      console.error('Supabase credentials missing:', { 
        hasUrl: !!supabaseUrl, 
        hasKey: !!supabaseKey 
      })
      return NextResponse.json(
        { success: false, error: 'Supabase configuration is missing. Please check environment variables.' },
        { status: 500 }
      )
    }

    console.log('Supabase URL configured:', supabaseUrl)

    // Delete old profile image if exists
    const existingStaff = await prisma.staff.findUnique({
      where: { id: staffId },
      select: { profile_image: true }
    })

    if (existingStaff?.profile_image) {
      console.log('Deleting old image:', existingStaff.profile_image)
      // Extract file path from URL
      const oldUrl = existingStaff.profile_image
      const urlParts = oldUrl.split('/storage/v1/object/public/staff-files/')
      if (urlParts.length > 1) {
        const oldPath = urlParts[1]
        try {
          await supabase.storage.from('staff-files').remove([oldPath])
          console.log('Old image deleted successfully')
        } catch (error) {
          console.error('Error deleting old image:', error)
        }
      }
    }

    // Upload to Supabase Storage
    console.log('Starting upload to Supabase...')
    const { data, error } = await supabase.storage
      .from('staff-files')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true
      })

    if (error) {
      console.error('Supabase upload error:', {
        message: error.message,
        statusCode: error.statusCode,
        error: error
      })
      return NextResponse.json(
        { 
          success: false, 
          error: `Failed to upload image: ${error.message}`,
          details: error.statusCode 
        },
        { status: 500 }
      )
    }

    console.log('Upload successful:', data)

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('staff-files')
      .getPublicUrl(filePath)

    const publicUrl = urlData.publicUrl
    console.log('Public URL generated:', publicUrl)

    // Update staff profile with new image URL
    await prisma.staff.update({
      where: { id: staffId },
      data: { profile_image: publicUrl }
    })

    console.log('Database updated with new image URL')

    return NextResponse.json({
      success: true,
      imageUrl: publicUrl,
      message: 'Profile image uploaded successfully'
    })
  } catch (error: any) {
    console.error('Profile image upload error:', {
      message: error?.message,
      stack: error?.stack,
      error
    })
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to upload profile image',
        details: error?.message 
      },
      { status: 500 }
    )
  }
}

