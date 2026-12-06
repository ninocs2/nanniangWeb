const path = require('node:path')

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
      watch: false,
      max_memory_restart: '2048M',
      out_file: path.join(__dirname, 'logs/pm2-out.log'),
      error_file: path.join(__dirname, 'logs/pm2-error.log'),
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: '8964',
        NITRO_HOST: '0.0.0.0',
        NITRO_PORT: '8964',
        NUXT_API_BASE: 'https://api.ninocs.com:26485',
        NUXT_PUBLIC_GEETEST_CAPTCHA_ID: '1bb896ab64fb63ec95d99ed6c8640130'
      }
    }
  ]
}
