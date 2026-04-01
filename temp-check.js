const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Find the client with email ayoubaitsalah1997@gmail.com
  const client = await prisma.clients.findFirst({
    where: { email: 'ayoubaitsalah1997@gmail.com' }
  });
  
  console.log('Client data:');
  console.log(JSON.stringify(client, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
