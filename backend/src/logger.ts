/**
 * @file logger.ts
 * @description Logger minimal yang hanya menerima metadata aman
 * (`orderId`, `tagihanId`, `status`, dst.). Jangan pernah mengirim token,
 * server key, private key, atau payload mentah ke logger.
 */

export type LogMeta = Record<string, string | number | boolean | null | undefined>;

export interface Logger {
  info(event: string, meta?: LogMeta): void;
  warn(event: string, meta?: LogMeta): void;
  error(event: string, meta?: LogMeta): void;
}

function write(level: 'info' | 'warn' | 'error', event: string, meta?: LogMeta): void {
  const line = { level, event, ...(meta ?? {}) };
  const text = JSON.stringify(line);
  if (level === 'error') {
    console.error(text);
  } else if (level === 'warn') {
    console.warn(text);
  } else {
    console.log(text);
  }
}

export const consoleLogger: Logger = {
  info: (event, meta) => write('info', event, meta),
  warn: (event, meta) => write('warn', event, meta),
  error: (event, meta) => write('error', event, meta),
};

/** Logger tanpa output untuk pengujian. */
export const silentLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};
