import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { authenticateToken } from '../middleware/auth.js';

let io: Server | undefined;
export function attachSockets(server: HttpServer) {
  io = new Server(server, {
    cors: { origin: env.CLIENT_ORIGINS }, maxHttpBufferSize: 16384,
    allowRequest: (req, callback) => callback(null, !req.headers.origin || env.CLIENT_ORIGINS.includes(req.headers.origin)),
  });
  io.use(async (socket, next) => {
    try {
      if (typeof socket.handshake.auth.token !== 'string') throw new Error();
      socket.data.user = await authenticateToken(socket.handshake.auth.token);
      next();
    } catch { next(new Error('Unauthorized')); }
  });
  io.on('connection', socket => {
    // Clients cannot choose arbitrary rooms or broadcast to other users.
    void socket.join(`user:${socket.data.user.id}`);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.user.expiresAt - Date.now()));
    socket.on('disconnect', () => clearTimeout(timer));
  });
  return io;
}
export function emitNotification(userId: string, data: unknown) { io?.to(`user:${userId}`).emit('notification:new', data); }
