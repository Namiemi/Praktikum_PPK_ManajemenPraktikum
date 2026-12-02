/**
 * @file server.ts
 * @description Entry point lokal / Render (`npm start`).
 */

import 'dotenv/config';

import { createProductionApp } from './production';

const port = Number((process.env.PORT ?? '3001').trim());
const app = createProductionApp();

const server = app.listen(Number.isInteger(port) && port > 0 ? port : 3001, () => {
  console.log(`[backend] payment API listening on port ${port}`);
});

function shutdown(): void {
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
