require('./environment');
const { Pool } = require('pg');

const poolConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      database: process.env.PGDATABASE || 'campus_resource_management',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD,
    };

if (process.env.PGSSLMODE === 'require') {
  poolConfig.ssl = { rejectUnauthorized: process.env.PGSSL_REJECT_UNAUTHORIZED !== 'false' };
}

const pool = new Pool({ ...poolConfig, max: 10, idleTimeoutMillis: 30000 });
pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});

module.exports = pool;