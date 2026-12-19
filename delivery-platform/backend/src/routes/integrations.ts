import { Router } from "express";
import { createInboundOrder, createOrderSchema } from "../services/orderCreator";
import { runDispatchTick } from "../services/dispatchEngine";
import { requireIntegrationKey } from "../utils/auth";

export const integrationsRouter = Router();

/**
 * POST /api/integrations/orders
 * API-key protected endpoint invoked by kwalitybakersfield.com (/order?branch=...)
 * or the Kwality customer mobile app when a delivery order is confirmed & paid.
 */
integrationsRouter.post("/orders", requireIntegrationKey, async (req, res) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid inbound order payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const order = await createInboundOrder(parsed.data);

    // Kick dispatch immediately without blocking HTTP response
    void runDispatchTick();

    res.status(201).json({
      ok: true,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        branchId: order.branchId,
        status: order.status,
        orderTempType: order.orderTempType,
        coldMeltLimitMinutes: order.coldMeltLimitMinutes,
        predictedPrepMinutes: order.predictedPrepMinutes,
        predictedReadyAt: order.predictedReadyAt,
        deliveryOtp: order.deliveryOtp,
        promoCode: order.promoCode,
        promoDiscountUsd: order.promoDiscountUsd,
        tipUsd: order.tipUsd,
        customerTotalUsd: order.customerTotalUsd,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create order";
    if (msg.includes("duplicate key")) {
      res.status(409).json({ error: "Duplicate externalOrderRef" });
      return;
    }
    console.error("[Integrations] POST /orders error:", err);
    res.status(500).json({ error: msg });
  }
});
