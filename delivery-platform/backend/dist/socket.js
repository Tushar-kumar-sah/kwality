"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSocketServer = createSocketServer;
const socket_io_1 = require("socket.io");
const env_1 = require("./config/env");
const dispatchEngine_1 = require("./services/dispatchEngine");
const auth_1 = require("./utils/auth");
function createSocketServer(httpServer) {
    const io = new socket_io_1.Server(httpServer, {
        cors: {
            origin: env_1.env.corsOrigins,
            credentials: true,
        },
    });
    // Authenticate riders via JWT (or admin debug clients via adminApiKey)
    io.use((socket, next) => {
        const token = socket.handshake.auth?.token;
        const adminKey = socket.handshake.auth?.adminKey;
        if (adminKey && adminKey === env_1.env.adminApiKey) {
            socket.data.role = "ADMIN";
            next();
            return;
        }
        if (token) {
            try {
                const rider = (0, auth_1.verifyRiderToken)(token);
                socket.data.role = "RIDER";
                socket.data.rider = rider;
                next();
                return;
            }
            catch {
                next(new Error("Invalid rider JWT"));
                return;
            }
        }
        next(new Error("Authentication required"));
    });
    io.on("connection", (socket) => {
        if (socket.data.role === "ADMIN") {
            socket.join("admin");
        }
        else if (socket.data.rider?.sub) {
            const riderId = String(socket.data.rider.sub);
            socket.join(`rider:${riderId}`);
            socket.on("offer:accept", async (data, ack) => {
                const result = await (0, dispatchEngine_1.acceptOffer)({
                    offerId: String(data?.offerId || ""),
                    riderId,
                });
                if (typeof ack === "function")
                    ack(result);
            });
            socket.on("offer:reject", async (data, ack) => {
                const result = await (0, dispatchEngine_1.rejectOffer)({
                    offerId: String(data?.offerId || ""),
                    riderId,
                });
                if (typeof ack === "function")
                    ack(result);
            });
        }
    });
    (0, dispatchEngine_1.registerDispatchEmitter)({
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
//# sourceMappingURL=socket.js.map