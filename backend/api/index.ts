/**
 * @file api/index.ts
 * @description Entry point Vercel (`vercel.json` mengarahkan semua route ke sini).
 */

import { createProductionApp } from '../src/production';

export default createProductionApp();
