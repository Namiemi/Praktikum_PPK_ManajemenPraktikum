/**
 * @file routes.ts
 * @description Empat endpoint REST pembayaran sesuai §5.2 sprint-4.md.
 */

import { Router, type Request, type RequestHandler, type Response } from 'express';

import { createAuthMiddleware, getUid, type VerifyIdToken } from '../auth';
import type { PaymentService } from './service';

function asyncHandler(
  handler: (req: Request, res: Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    handler(req, res).catch(next);
  };
}

function orderIdParam(req: Request): string {
  const value = req.params.orderId;
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export function createPaymentRouter(
  service: PaymentService,
  verifyIdToken: VerifyIdToken
): Router {
  const router = Router();
  const auth = createAuthMiddleware(verifyIdToken);

  // 1) POST /api/payments/create
  router.post(
    '/create',
    auth,
    asyncHandler(async (req, res) => {
      const uid = getUid(res);
      const result = await service.createPayment(uid, req.body);
      res.status(200).json(result);
    })
  );

  // 2) POST /api/payments/webhook (publik, diverifikasi signature)
  router.post(
    '/webhook',
    asyncHandler(async (req, res) => {
      const result = await service.handleWebhook(req.body);
      res.status(200).json(result);
    })
  );

  // 3) GET /api/payments/:orderId/status
  router.get(
    '/:orderId/status',
    auth,
    asyncHandler(async (req, res) => {
      const uid = getUid(res);
      const result = await service.getStatus(uid, orderIdParam(req));
      res.status(200).json(result);
    })
  );

  // 4) POST /api/payments/:orderId/cancel
  router.post(
    '/:orderId/cancel',
    auth,
    asyncHandler(async (req, res) => {
      const uid = getUid(res);
      const result = await service.cancelPayment(uid, orderIdParam(req));
      res.status(200).json(result);
    })
  );

  return router;
}
