import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requireStaff } from '@/lib/staffAuth'
import { supabase } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const formData = await request.formData()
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

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024 // 5MB
    if (file.size > maxSize) {
      console.error('File too large:', file.size)
      return NextResponse.json(
        { success: false, error: 'File size exceeds 5MB limit' },
        { status: 400 }
      )
    }

    // Check Supabase configuration
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    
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

    const supabaseHost = (() => {
      try {
        return new URL(supabaseUrl).host
      } catch {
        return null
      }
    })()
    const supabaseProjectRef = supabaseHost ? supabaseHost.split('.')[0] : null

    console.log('Supabase URL configured:', supabaseUrl)

    const adminSupabase = supabaseServiceRoleKey
      ? createClient(supabaseUrl, supabaseServiceRoleKey, {
          auth: { persistSession: false }
        })
      : null

    const bucketClient = adminSupabase ?? supabase

    // Only service role can list/create buckets reliably
    if (adminSupabase) {
      console.log('Checking if tickets bucket exists...')
      const { data: buckets, error: bucketsError } = await adminSupabase.storage.listBuckets()

      if (bucketsError) {
        console.error('Error listing buckets:', bucketsError)
        return NextResponse.json(
          { 
            success: false, 
            error: `Failed to access storage: ${bucketsError.message}`,
            details: bucketsError.statusCode 
          },
          { status: 500 }
        )
      }

      let ticketsBucket = buckets?.find(b => b.name === 'tickets')

      if (!ticketsBucket) {
        console.log('Tickets bucket missing. Creating with service role...')
        const { data: createdBucket, error: createError } = await adminSupabase.storage.createBucket(
          'tickets',
          {
            public: true,
            fileSizeLimit: 5 * 1024 * 1024,
            allowedMimeTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
          }
        )

        if (createError) {
          console.error('Failed to create tickets bucket:', createError)
        } else {
          console.log('Tickets bucket created:', createdBucket)
          ticketsBucket = { name: 'tickets', public: true }
        }
      }

      if (!ticketsBucket) {
        console.error('Tickets bucket not found. Available buckets:', buckets?.map(b => b.name))
        return NextResponse.json(
          { 
            success: false, 
            error: 'Tickets bucket not found. Please create the "tickets" bucket in Supabase Storage.',
            details: '404',
            availableBuckets: buckets?.map(b => b.name) || [],
            supabaseProjectRef,
            supabaseHost,
            bucket: 'tickets'
          },
          { status: 500 }
        )
      }

      console.log('Tickets bucket found:', { name: ticketsBucket.name, public: ticketsBucket.public })
    }

    // Generate unique file path (using subfolder like profile images)
    const timestamp = Date.now()
    const randomString = Math.random().toString(36).substring(2, 15)
    const fileExtension = file.name.split('.').pop()
    const fileName = `${timestamp}-${randomString}.${fileExtension}`
    const filePath = `tickets/${fileName}`

    console.log('Uploading to path:', filePath)

    // Upload to Supabase Storage
    console.log('Starting upload to Supabase...')
    const { data, error } = await bucketClient.storage
      .from('tickets')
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
      
      // Provide more helpful error messages
      let errorMessage = error.message
      if (error.message?.includes('Bucket not found') || error.statusCode === 404) {
        errorMessage = 'Tickets bucket not found. Please ensure the "tickets" bucket exists in Supabase Storage and is public.'
      } else if (error.message?.includes('new row violates') || error.message?.includes('policy')) {
        errorMessage = 'Upload permission denied. Please check bucket policies in Supabase. The bucket needs INSERT policy for authenticated users.'
      }
      
      return NextResponse.json(
        { 
          success: false, 
          error: `Failed to upload image: ${errorMessage}`,
          details: error.statusCode?.toString() || '500',
          supabaseProjectRef,
          supabaseHost,
          bucket: 'tickets',
          filePath
        },
        { status: 500 }
      )
    }

    console.log('Upload successful:', data)

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('tickets')
      .getPublicUrl(filePath)

    const publicUrl = urlData.publicUrl
    console.log('Public URL generated:', publicUrl)

    return NextResponse.json({
      success: true,
      url: publicUrl,
      path: filePath
    })
  } catch (error: any) {
    console.error('Ticket image upload error:', {
      message: error?.message,
      stack: error?.stack,
      error
    })
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to upload file',
        details: error?.message 
      },
      { status: 500 }
    )
  }
}

