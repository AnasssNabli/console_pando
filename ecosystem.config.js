module.exports = {
  apps: [
    {
      name: 'panddo',
      script: './start.sh',
      cwd: '/var/www/qunvert',
      interpreter: '/bin/bash',
      env: {
        NODE_ENV: 'production'
      }
    },
    {
      name: 'stripe-import',
      script: 'npx',
      args: 'tsx scripts/import-stripe-transactions.ts',
      cwd: '/var/www/qunvert',
      cron_restart: '*/5 * * * *',
      autorestart: false,
      watch: false,
      env: {
        NODE_ENV: 'production'
      }
    },
    {
      name: 'payments-sync',
      script: 'npx',
      args: 'tsx scripts/sync-stripe-payments.ts',
      cwd: '/var/www/qunvert',
      cron_restart: '*/5 * * * *',
      autorestart: false,
      watch: false,
      env: {
        NODE_ENV: 'production'
      }
    },
    {
      name: 'payouts-sync',
      script: 'npx',
      args: 'tsx scripts/sync-stripe-payouts.ts',
      cwd: '/var/www/qunvert',
      cron_restart: '*/10 * * * *', // Every 10 minutes
      autorestart: false,
      watch: false,
      env: {
        NODE_ENV: 'production'
      }
    }
  ]
}
