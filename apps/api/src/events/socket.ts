import type { Server as HttpServer } from 'node:http';
import type { Response } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env.js';
import { RiderModel } from '../database/models/index.js';
import { authenticateAccessToken, isStaffRole } from '../middlewares/auth.js';
import { verifiedOrderNumbers } from '../modules/operations/orderAccess.js';

let io: SocketIOServer | null = null;

interface SseClient {
  id: string;
  res: Response;
  rooms: Set<string>;
}

const sseClients = new Map<string, SseClient>();

function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  if ([env.storefrontUrl, env.adminUrl, env.riderUrl].includes(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+\.)?elitenonveg\.com$/i.test(origin)) return true;
  if (/\.devtunnels\.ms$/i.test(origin)) return true;
  return false;
}

/** The approved rider profile behind a login, if there is one. */
export function findActiveRider(user: { id: string; phone?: string }) {
  return RiderModel.findOne({
    $or: [{ userId: user.id }, ...(user.phone ? [{ phone: user.phone }] : [])],
    isActive: true,
    kycStatus: { $ne: 'REJECTED' },
  });
}

export function initSocket(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
      credentials: true,
    },
  });

  // Clients connect with io(url, { auth: { token } }). Every room is decided here from the login or the
  // order token, never from an id the client claims.
  io.on('connection', async (socket) => {
    socket.on('join:order', (ref: string) => {
      for (const orderNumber of verifiedOrderNumbers([ref])) socket.join(`order:${orderNumber}`);
    });

    const user = await authenticateAccessToken(String(socket.handshake.auth?.token || ''));
    if (!user) return;

    if (isStaffRole(user.roleCode)) {
      socket.join('admin');
      return;
    }
    socket.join(`user:${user.id}`);
    const phone = String(user.phone || '').replace(/\D/g, '').slice(-10);
    if (phone) socket.join(`phone:${phone}`);

    const rider = await findActiveRider(user).catch(() => null);
    if (!rider) return;
    socket.join(['riders', `rider:${String(rider._id)}`]);
  });

  return io;
}

export function subscribeSseClient(clientId: string, res: Response, rooms: string[]): () => void {
  const roomSet = new Set(rooms.filter(Boolean));
  sseClients.set(clientId, { id: clientId, res, rooms: roomSet });
  return () => {
    sseClients.delete(clientId);
  };
}

export function getRealtimeStats() {
  const byRoom: Record<string, number> = {};
  for (const client of sseClients.values()) {
    for (const r of client.rooms) {
      byRoom[r] = (byRoom[r] || 0) + 1;
    }
  }
  return {
    sseConnectedCount: sseClients.size,
    byRoom,
  };
}

export function emitRealtimeToRooms(event: string, payload: unknown, rooms: string[]): number {
  const uniqueRooms = Array.from(new Set(rooms.filter(Boolean)));
  if (io) {
    if (uniqueRooms.length > 0) {
      let target = io.to(uniqueRooms[0]);
      for (let i = 1; i < uniqueRooms.length; i += 1) {
        target = target.to(uniqueRooms[i]);
      }
      target.emit(event, payload);
    } else {
      io.emit(event, payload);
    }
  }

  let deliveredStreams = 0;
  const frame = `event: ${event}\ndata: ${JSON.stringify({ event, payload, at: new Date().toISOString() })}\n\n`;
  for (const [id, client] of sseClients.entries()) {
    const matches =
      uniqueRooms.length === 0 ||
      uniqueRooms.some((r) => client.rooms.has(r));
    if (matches) {
      try {
        client.res.write(frame);
        deliveredStreams += 1;
      } catch {
        sseClients.delete(id);
      }
    }
  }
  return deliveredStreams;
}

export function emitRealtime(event: string, payload: unknown, room?: string): number {
  return emitRealtimeToRooms(event, payload, room ? [room] : []);
}
