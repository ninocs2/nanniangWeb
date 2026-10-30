const path = require('node:path')

const productionEnv = {
  NODE_ENV: 'production',
  HOST: process.env.HOST || '0.0.0.0',
  PORT: process.env.PORT || '8964',
  NUXT_API_BASE: process.env.NUXT_API_BASE || 'https://api.ninocs.com:26485'
}

module.exports = {
  apps: [
    {
      name: 'nanniang-web',
      cwd: __dirname,
      script: path.join(__dirname, '.output/server/index.mjs'),
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '512M',
      env_production: productionEnv
    }
  ]
}
