import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'
import * as path from 'path'
import * as dotenv from 'dotenv'

// Load environment variables
dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

console.log('\n🚀 Uploading Qunvert Logo to Supabase\n')
console.log('=' .repeat(50))

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function uploadLogo() {
  try {
    // Read logo files
    const logoPngPath = path.join(process.cwd(), 'public', 'images', 'logo.png')
    const logoGifPath = path.join(process.cwd(), 'public', 'images', 'logo.gif')
    
    // Check which logos exist
    const pngExists = fs.existsSync(logoPngPath)
    const gifExists = fs.existsSync(logoGifPath)
    
    console.log('📸 Logo files found:')
    console.log(`   PNG: ${pngExists ? '✅' : '❌'}`)
    console.log(`   GIF: ${gifExists ? '✅' : '❌'}`)
    
    if (!pngExists && !gifExists) {
      console.error('\n❌ No logo files found!')
      return
    }
    
    const results: any = {}
    
    // Upload PNG logo
    if (pngExists) {
      console.log('\n📤 Uploading PNG logo...')
      const pngBuffer = fs.readFileSync(logoPngPath)
      const pngSize = (pngBuffer.length / 1024).toFixed(2)
      console.log(`   Size: ${pngSize} KB`)
      
      const { data: pngData, error: pngError } = await supabase.storage
        .from('Qunvert')
        .upload('logo.png', pngBuffer, {
          contentType: 'image/png',
          cacheControl: '3600',
          upsert: true
        })
      
      if (pngError) {
        console.error('❌ PNG upload failed:', pngError.message)
      } else {
        const { data: pngUrlData } = supabase.storage
          .from('Qunvert')
          .getPublicUrl('logo.png')
        
        results.png = pngUrlData.publicUrl
        console.log('✅ PNG uploaded successfully!')
        console.log(`   URL: ${results.png}`)
      }
    }
    
    // Upload GIF logo
    if (gifExists) {
      console.log('\n📤 Uploading GIF logo...')
      const gifBuffer = fs.readFileSync(logoGifPath)
      const gifSize = (gifBuffer.length / 1024).toFixed(2)
      console.log(`   Size: ${gifSize} KB`)
      
      const { data: gifData, error: gifError } = await supabase.storage
        .from('Qunvert')
        .upload('logo.gif', gifBuffer, {
          contentType: 'image/gif',
          cacheControl: '3600',
          upsert: true
        })
      
      if (gifError) {
        console.error('❌ GIF upload failed:', gifError.message)
      } else {
        const { data: gifUrlData } = supabase.storage
          .from('Qunvert')
          .getPublicUrl('logo.gif')
        
        results.gif = gifUrlData.publicUrl
        console.log('✅ GIF uploaded successfully!')
        console.log(`   URL: ${results.gif}`)
      }
    }
    
    console.log('\n' + '='.repeat(50))
    console.log('🎉 Upload Complete!')
    console.log('='.repeat(50))
    
    console.log('\n📝 Add these URLs to your .env.local:\n')
    if (results.png) {
      console.log(`NEXT_PUBLIC_LOGO_URL="${results.png}"`)
    }
    if (results.gif) {
      console.log(`NEXT_PUBLIC_LOGO_GIF_URL="${results.gif}"`)
    }
    
    console.log('\n✅ Now you can use these URLs instead of /images/logo.png!\n')
    
  } catch (error: any) {
    console.error('\n❌ Error:', error.message)
    console.error(error)
  }
}

uploadLogo()

