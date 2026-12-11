const app = require('./app');
const config = require('./config/environment');
const pool = require('./config/database');

const server = app.listen(config.port, () => {
  console.info(`CRMS API listening on port ${config.port} (${config.nodeEnv})`);
});

async function shutdown(signal) {
  console.info(`${signal} received; closing server`);
  server.close(async (error) => {
    if (error) {
      console.error('HTTP server shutdown failed:', error.message);
      process.exitCode = 1;
    }
    await pool.end();
    process.exit();
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));