import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'
import * as path from 'path'
import * as dotenv from 'dotenv'

// Load environment variables
dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

console.log('\n🧪 Testing Supabase Storage Upload\n')
console.log('=' .repeat(50))

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Supabase credentials not found!')
  console.error('   NEXT_PUBLIC_SUPABASE_URL:', supabaseUrl ? '✅ Set' : '❌ Missing')
  console.error('   NEXT_PUBLIC_SUPABASE_ANON_KEY:', supabaseAnonKey ? '✅ Set' : '❌ Missing')
  process.exit(1)
}

console.log('✅ Supabase URL:', supabaseUrl.substring(0, 30) + '...')
console.log('✅ Supabase Key:', supabaseAnonKey.substring(0, 20) + '...')

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function testUpload() {
  try {
    // 1. List buckets
    console.log('\n📦 Step 1: Listing buckets...')
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets()
    
    if (bucketsError) {
      console.error('❌ Error listing buckets:', bucketsError)
      return
    }
    
    console.log(`✅ Found ${buckets?.length || 0} bucket(s):`)
    buckets?.forEach((bucket: any) => {
      console.log(`   - ${bucket.name} (public: ${bucket.public})`)
    })
    
    // Check if staff-files bucket exists
    const staffFilesBucket = buckets?.find((b: any) => b.name === 'staff-files')
    if (!staffFilesBucket) {
      console.error('\n❌ "staff-files" bucket not found!')
      console.error('   Please create it in Supabase Dashboard:')
      console.error('   1. Go to Storage → New Bucket')
      console.error('   2. Name: staff-files')
      console.error('   3. Public: ✅ YES')
      return
    }
    
    console.log('✅ "staff-files" bucket exists and is ' + (staffFilesBucket.public ? 'PUBLIC ✅' : 'PRIVATE ❌'))
    
    // 2. Read logo file
    console.log('\n📸 Step 2: Reading logo file...')
    const logoPath = path.join(process.cwd(), 'public', 'images', 'logo.png')
    
    if (!fs.existsSync(logoPath)) {
      console.error('❌ Logo file not found at:', logoPath)
      return
    }
    
    const logoBuffer = fs.readFileSync(logoPath)
    const logoSize = (logoBuffer.length / 1024).toFixed(2)
    console.log(`✅ Logo loaded: ${logoSize} KB`)
    
    // 3. Upload logo
    console.log('\n⬆️  Step 3: Uploading logo to Supabase...')
    const fileName = `test-upload-${Date.now()}.png`
    const filePath = `test-uploads/${fileName}`
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('staff-files')
      .upload(filePath, logoBuffer, {
        contentType: 'image/png',
        cacheControl: '3600',
        upsert: false
      })
    
    if (uploadError) {
      console.error('❌ Upload failed:', uploadError)
      console.error('   Error details:', JSON.stringify(uploadError, null, 2))
      return
    }
    
    console.log('✅ Upload successful!')
    console.log('   Path:', uploadData.path)
    
    // 4. Get public URL
    console.log('\n🔗 Step 4: Getting public URL...')
    const { data: urlData } = supabase.storage
      .from('staff-files')
      .getPublicUrl(filePath)
    
    console.log('✅ Public URL:', urlData.publicUrl)
    
    // 5. Verify file exists
    console.log('\n🔍 Step 5: Verifying file exists...')
    const { data: listData, error: listError } = await supabase.storage
      .from('staff-files')
      .list('test-uploads', {
        limit: 10,
        offset: 0,
        sortBy: { column: 'created_at', order: 'desc' }
      })
    
    if (listError) {
      console.error('❌ Error listing files:', listError)
      return
    }
    
    const uploadedFile = listData?.find((f: any) => f.name === fileName)
    if (uploadedFile) {
      console.log('✅ File verified in storage:')
      console.log(`   Name: ${uploadedFile.name}`)
      console.log(`   Size: ${(uploadedFile.metadata?.size / 1024).toFixed(2)} KB`)
      console.log(`   Created: ${uploadedFile.created_at}`)
    }
    
    // 6. Cleanup - delete test file
    console.log('\n🗑️  Step 6: Cleaning up test file...')
    const { error: deleteError } = await supabase.storage
      .from('staff-files')
      .remove([filePath])
    
    if (deleteError) {
      console.warn('⚠️  Warning: Could not delete test file:', deleteError.message)
    } else {
      console.log('✅ Test file cleaned up')
    }
    
    console.log('\n' + '='.repeat(50))
    console.log('🎉 ALL TESTS PASSED!')
    console.log('='.repeat(50))
    console.log('\n✅ Your Supabase Storage is configured correctly!')
    console.log('✅ You can now upload profile images in the app.')
    console.log('\n')
    
  } catch (error: any) {
    console.error('\n❌ Unexpected error:', error.message)
    console.error(error)
  }
}

// Run the test
testUpload()

