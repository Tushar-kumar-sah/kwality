import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";

let riderSocket: Socket | null = null;
let riderSocketToken: string | null = null;

export function getRiderSocket(token: string): Socket {
  if (riderSocket && riderSocketToken === token) {
    if (!riderSocket.connected) riderSocket.connect();
    return riderSocket;
  }

  if (riderSocket) {
    riderSocket.disconnect();
    riderSocket = null;
  }

  riderSocketToken = token;
  riderSocket = io(API_BASE_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: Infinity,
  });

  return riderSocket;
}

export function disconnectRiderSocket(): void {
  if (riderSocket) {
    riderSocket.disconnect();
    riderSocket = null;
    riderSocketToken = null;
  }
}

export function createAdminSocket(adminKey: string): Socket {
  return io(API_BASE_URL, {
    auth: { adminKey },
    transports: ["websocket", "polling"],
    reconnection: true,
  });
}
