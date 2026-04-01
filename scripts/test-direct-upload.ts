import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'
import * as path from 'path'
import * as dotenv from 'dotenv'

// Load environment variables
dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

console.log('\n🧪 Direct Bucket Access Test\n')
console.log('=' .repeat(50))

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function testDirectUpload() {
  try {
    // Try to upload directly to staff-files bucket
    console.log('📸 Reading logo file...')
    const logoPath = path.join(process.cwd(), 'public', 'images', 'logo.png')
    const logoBuffer = fs.readFileSync(logoPath)
    const logoSize = (logoBuffer.length / 1024).toFixed(2)
    console.log(`✅ Logo loaded: ${logoSize} KB`)
    
    console.log('\n⬆️  Attempting direct upload to staff-files bucket...')
    const fileName = `test-${Date.now()}.png`
    const filePath = `test-uploads/${fileName}`
    
    const { data, error } = await supabase.storage
      .from('staff-files')
      .upload(filePath, logoBuffer, {
        contentType: 'image/png',
        cacheControl: '3600',
        upsert: true
      })
    
    if (error) {
      console.error('\n❌ Upload failed!')
      console.error('Error code:', error.statusCode)
      console.error('Error message:', error.message)
      console.error('\nPossible issues:')
      console.error('1. Bucket policies not set correctly')
      console.error('2. Anon key does not have upload permissions')
      console.error('3. Bucket is not truly public')
      console.error('\nFull error:', JSON.stringify(error, null, 2))
      return false
    }
    
    console.log('✅ Upload successful!')
    console.log('   Path:', data.path)
    
    // Get public URL
    const { data: urlData } = supabase.storage
      .from('staff-files')
      .getPublicUrl(filePath)
    
    console.log('✅ Public URL:', urlData.publicUrl)
    
    // Try to list files
    console.log('\n🔍 Listing files in test-uploads...')
    const { data: files, error: listError } = await supabase.storage
      .from('staff-files')
      .list('test-uploads')
    
    if (listError) {
      console.error('⚠️  Could not list files:', listError.message)
    } else {
      console.log(`✅ Found ${files?.length || 0} file(s)`)
    }
    
    // Cleanup
    console.log('\n🗑️  Cleaning up...')
    await supabase.storage.from('staff-files').remove([filePath])
    console.log('✅ Test file deleted')
    
    console.log('\n' + '='.repeat(50))
    console.log('🎉 SUCCESS! Supabase Storage is working!')
    console.log('='.repeat(50))
    console.log('\n✅ You can now upload profile images in the app!')
    
    return true
    
  } catch (error: any) {
    console.error('\n❌ Unexpected error:', error.message)
    console.error(error)
    return false
  }
}

testDirectUpload()

