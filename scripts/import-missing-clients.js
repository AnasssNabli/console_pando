const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const prisma = new PrismaClient();

// Phone prefix to country mapping
const PHONE_COUNTRY_MAP = {
  '212': 'MA', // Morocco
  '213': 'DZ', // Algeria
  '216': 'TN', // Tunisia
  '33': 'FR',  // France
  '44': 'GB',  // UK
  '1': 'US',   // USA
  '971': 'AE', // UAE
  '966': 'SA', // Saudi Arabia
  '34': 'ES',  // Spain
  '49': 'DE',  // Germany
  '39': 'IT',  // Italy
  '31': 'NL',  // Netherlands
  '852': 'HK', // Hong Kong
};

function getCountryFromPhone(phone) {
  if (!phone) return null;
  const cleaned = phone.replace(/\D/g, '');
  // Check longer prefixes first
  const sortedPrefixes = Object.entries(PHONE_COUNTRY_MAP).sort((a, b) => b[0].length - a[0].length);
  for (const [prefix, country] of sortedPrefixes) {
    if (cleaned.startsWith(prefix)) return country;
  }
  return null;
}

function formatPhone(phone) {
  if (!phone) return null;
  const cleaned = phone.replace(/\D/g, '');
  if (!cleaned) return null;
  return '+' + cleaned;
}

function parseValue(val) {
  if (val === 'NULL' || val === 'null') return null;
  if (val === 'true') return true;
  if (val === 'false') return false;
  // Remove surrounding quotes
  if (val.startsWith("'") && val.endsWith("'")) {
    return val.slice(1, -1);
  }
  return val;
}

async function main() {
  const sqlPath = path.join(__dirname, '../.cursor/commands/clients.sql');
  const sqlContent = fs.readFileSync(sqlPath, 'utf-8');
  
  const lines = sqlContent.split('\n');
  const users = [];
  
  for (const line of lines) {
    if (!line.trim().startsWith('INSERT INTO users')) continue;
    
    // Extract VALUES part
    const valuesMatch = line.match(/VALUES\s*\((.+)\);$/);
    if (!valuesMatch) continue;
    
    const valuesStr = valuesMatch[1];
    
    // Parse values carefully (handling quotes and nested JSON)
    const values = [];
    let current = '';
    let inQuote = false;
    let braceDepth = 0;
    
    for (let i = 0; i < valuesStr.length; i++) {
      const char = valuesStr[i];
      
      if (char === "'" && valuesStr[i-1] !== '\\') {
        inQuote = !inQuote;
        current += char;
      } else if (char === '{' && inQuote) {
        braceDepth++;
        current += char;
      } else if (char === '}' && inQuote) {
        braceDepth--;
        current += char;
      } else if (char === ',' && !inQuote && braceDepth === 0) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    if (values.length < 17) continue;
    
    // Parse each field
    const id = parseInt(values[0]);
    const email = parseValue(values[1]);
    const username = parseValue(values[2]);
    // password = values[3]
    const phone = parseValue(values[4]);
    const role = parseValue(values[5]);
    const country = parseValue(values[6]);
    const ipAddress = parseValue(values[7]);
    const emailVerified = parseValue(values[8]);
    // tokens and resets = values[9-14]
    const metadataStr = parseValue(values[15]);
    const createdAt = parseValue(values[16]);
    // updatedAt = values[17]
    
    let metadata = {};
    try {
      if (metadataStr) {
        metadata = JSON.parse(metadataStr);
      }
    } catch (e) {}
    
    users.push({
      id,
      email: email?.toLowerCase(),
      username,
      phone,
      role,
      country,
      ipAddress,
      fullName: metadata.fullName || username,
      clickId: metadata.qunvert_click_id || null,
      createdAt: createdAt ? new Date(createdAt) : new Date(),
    });
  }
  
  console.log(`Found ${users.length} users in SQL file`);
  
  // Get existing clients
  const existingClients = await prisma.clients.findMany({
    select: { email: true }
  });
  const existingEmails = new Set(existingClients.map(c => c.email?.toLowerCase()).filter(Boolean));
  
  console.log(`Existing clients in DB: ${existingEmails.size}`);
  
  // Filter missing users
  const missingUsers = users.filter(u => u.email && !existingEmails.has(u.email));
  console.log(`Missing users to import: ${missingUsers.length}`);
  
  // Get existing clicks
  const existingClicks = await prisma.clicks.findMany({
    select: { clickId: true }
  });
  const existingClickIds = new Set(existingClicks.map(c => c.clickId));
  
  console.log(`Existing clicks in DB: ${existingClickIds.size}`);
  
  // Collect unique clickIds from users that don't exist
  const missingClickIds = [];
  for (const user of users) {
    if (user.clickId && !existingClickIds.has(user.clickId)) {
      missingClickIds.push({
        clickId: user.clickId,
        country: user.country || getCountryFromPhone(user.phone),
        ipAddress: user.ipAddress,
        timestamp: user.createdAt,
      });
      existingClickIds.add(user.clickId);
    }
  }
  
  console.log(`Missing clicks to create: ${missingClickIds.length}`);
  
  // Import missing clicks
  let clicksCreated = 0;
  for (const click of missingClickIds) {
    try {
      await prisma.clicks.create({
        data: {
          id: crypto.randomUUID(),
          clickId: click.clickId,
          affiliateId: null,
          isOrganic: true,
          country: click.country,
          ipAddress: click.ipAddress,
          timestamp: click.timestamp,
        }
      });
      clicksCreated++;
    } catch (clickErr) {
      // Click might already exist, ignore
    }
  }
  console.log(`Clicks created: ${clicksCreated}`);
  
  // Import missing clients
  let imported = 0;
  for (const user of missingUsers) {
    try {
      // Determine country
      const country = user.country || getCountryFromPhone(user.phone);
      
      // Create client
      await prisma.clients.create({
        data: {
          id: crypto.randomUUID(),
          user_id: String(user.id),
          email: user.email,
          name: user.fullName,
          whatsapp: formatPhone(user.phone),
          country: country,
          affiliate_id: null,
          install_date: user.createdAt,
          current_plan: 'free',
          plan_status: 'trial',
          connected_profiles: 0,
          ai_tokens_usage: 0,
          metadata: { source: 'sql_import', original_id: user.id },
          updated_at: new Date(),
        }
      });
      imported++;
      
      if (imported % 50 === 0) {
        console.log(`Imported ${imported} clients...`);
      }
    } catch (err) {
      console.error(`Error importing ${user.email}:`, err.message);
    }
  }
  
  console.log('');
  console.log('=== Import Complete ===');
  console.log(`Clients imported: ${imported}`);
  console.log(`Clicks created: ${clicksCreated}`);
  
  // Final count
  const finalCount = await prisma.clients.count();
  const finalClicksCount = await prisma.clicks.count();
  console.log(`Total clients now: ${finalCount}`);
  console.log(`Total clicks now: ${finalClicksCount}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
