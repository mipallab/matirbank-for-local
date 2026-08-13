import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

let io = null;

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    },
  });

  // JWT Handshake Middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'defaultaccesssecretkey12345!');
      const user = await User.findById(decoded.id);

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = user;
      next();
    } catch (error) {
      return next(new Error('Authentication failed: ' + error.message));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    const userIdStr = user._id.toString();

    // Auto-join rooms
    socket.join(`user:${userIdStr}`);

    if (user.role === 'donor') {
      socket.join(`donor:${userIdStr}`);
    } else if (user.role === 'team_leader') {
      socket.join(`teamleader:${userIdStr}`);
    } else if (user.role === 'team_leader_head') {
      socket.join(`admin`);
    }

    console.log(`[SOCKET] User connected: ${user.name} (${user.role}) - Socket ID: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`[SOCKET] User disconnected: ${user.name} - Socket ID: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO has not been initialized yet!');
  }
  return io;
};

/**
 * Utility helper to emit event to one or multiple rooms
 * @param {string|string[]} rooms 
 * @param {string} event 
 * @param {object} payload 
 */
export const emitToRoom = (rooms, event, payload) => {
  if (!io) return;
  const roomList = Array.isArray(rooms) ? rooms : [rooms];
  roomList.forEach((r) => {
    if (r) {
      io.to(r).emit(event, payload);
      console.log(`[SOCKET EMIT] Room '${r}' -> Event '${event}'`, payload);
    }
  });
};
