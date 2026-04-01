import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    // Check if credentials are set
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({
        success: false,
        error: 'Supabase credentials not configured',
        details: {
          hasUrl: !!supabaseUrl,
          hasKey: !!supabaseKey,
          urlValue: supabaseUrl ? `${supabaseUrl.substring(0, 20)}...` : 'not set',
        }
      }, { status: 500 })
    }

    // Test bucket access
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets()

    if (bucketsError) {
      return NextResponse.json({
        success: false,
        error: 'Failed to access Supabase Storage',
        details: {
          message: bucketsError.message,
          statusCode: bucketsError.statusCode,
        }
      }, { status: 500 })
    }

    // Check if staff-files bucket exists
    const staffFilesBucket = buckets?.find((b: any) => b.name === 'staff-files')

    return NextResponse.json({
      success: true,
      message: 'Supabase connection successful',
      details: {
        url: `${supabaseUrl.substring(0, 30)}...`,
        bucketsFound: buckets?.length || 0,
        bucketNames: buckets?.map((b: any) => b.name) || [],
        staffFilesBucketExists: !!staffFilesBucket,
        staffFilesBucketPublic: staffFilesBucket?.public || false,
      }
    })
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: 'Unexpected error testing Supabase connection',
      details: {
        message: error?.message,
        type: error?.constructor?.name,
      }
    }, { status: 500 })
  }
}

