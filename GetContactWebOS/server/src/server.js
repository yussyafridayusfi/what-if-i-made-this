import { createApp } from './app.js';
import { bootstrapDevelopmentToken, config } from './config.js';

function printStartup() {
  console.log('GetContact WebOS server');
  console.log(`  environment : ${config.env}`);
  console.log(`  listening   : http://localhost:${config.port}`);
  console.log(`  client API  : /api`);
  if (!process.env.APP_ACCESS_TOKEN) {
    const generated = bootstrapDevelopmentToken(config);
    if (generated) {
      console.log(`  access token: generated for this development run at ${generated.file}`);
    } else {
      console.log('  access token: generated in memory only (set APP_ACCESS_TOKEN in .env)');
    }
  } else {
    console.log('  access token: configured from environment');
  }
  console.log('  disclaimer  : independent project, not affiliated with GetContact');
}

const app = await createApp();
const server = app.listen(config.port, () => {
  printStartup();
});

server.requestTimeout = 10 * 60 * 1000;
server.headersTimeout = 65 * 1000;
server.keepAliveTimeout = 72 * 1000;

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; stopping local processes...`);
  app.locals.services?.batch?.shutdown?.();
  app.locals.services?.registration?.shutdown?.();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error?.name || 'Error');
});
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error?.name || 'Error');
  shutdown('uncaughtException');
});
