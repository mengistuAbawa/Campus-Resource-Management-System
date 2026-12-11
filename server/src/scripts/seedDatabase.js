const fs = require('node:fs/promises');
const path = require('node:path');
const pool = require('../config/database');

const seedsDirectory = path.resolve(__dirname, '../../../database/seeds');

async function seedDatabase() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const filename of ['roles.sql', 'permissions.sql', 'injibara_university.sql']) {
      const sql = await fs.readFile(path.join(seedsDirectory, filename), 'utf8');
      await client.query(sql);
      console.info(`Applied seed: ${filename}`);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedDatabase()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { seedDatabase };
