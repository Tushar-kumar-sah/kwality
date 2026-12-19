import type { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { env } from "./config/env";
import {
  acceptOffer,
  rejectOffer,
  registerDispatchEmitter,
} from "./services/dispatchEngine";
import { verifyRiderToken } from "./utils/auth";

export function createSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  // Authenticate riders via JWT (or admin debug clients via adminApiKey)
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    const adminKey = socket.handshake.auth?.adminKey as string | undefined;

    if (adminKey && adminKey === env.adminApiKey) {
      socket.data.role = "ADMIN";
      next();
      return;
    }

    if (token) {
      try {
        const rider = verifyRiderToken(token);
        socket.data.role = "RIDER";
        socket.data.rider = rider;
        next();
        return;
      } catch {
        next(new Error("Invalid rider JWT"));
        return;
      }
    }

    next(new Error("Authentication required"));
  });

  io.on("connection", (socket) => {
    if (socket.data.role === "ADMIN") {
      socket.join("admin");
    } else if (socket.data.rider?.sub) {
      const riderId = String(socket.data.rider.sub);
      socket.join(`rider:${riderId}`);

      socket.on(
        "offer:accept",
        async (
          data: { offerId: string },
          ack?: (res: Record<string, unknown>) => void
        ) => {
          const result = await acceptOffer({
            offerId: String(data?.offerId || ""),
            riderId,
          });
          if (typeof ack === "function") ack(result);
        }
      );

      socket.on(
        "offer:reject",
        async (
          data: { offerId: string },
          ack?: (res: Record<string, unknown>) => void
        ) => {
          const result = await rejectOffer({
            offerId: String(data?.offerId || ""),
            riderId,
          });
          if (typeof ack === "function") ack(result);
        }
      );
    }
  });

  registerDispatchEmitter({
    emitOfferNew: (riderId, payload) => {
      io.to(`rider:${riderId}`).emit("offer:new", payload);
      io.to("admin").emit("offer:new", { riderId, ...payload });
    },
    emitOfferExpired: (riderId, payload) => {
      io.to(`rider:${riderId}`).emit("offer:expired", payload);
      io.to("admin").emit("offer:expired", { riderId, ...payload });
    },
    emitOrderStatus: (order) => {
      if (order.assignedRiderId) {
        io.to(`rider:${order.assignedRiderId}`).emit("order:status", order);
      }
      io.to("admin").emit("order:status", order);
    },
    emitAdminDebugUpdate: (snapshot) => {
      io.to("admin").emit("dispatch:debug", snapshot);
    },
  });

  return io;
}
