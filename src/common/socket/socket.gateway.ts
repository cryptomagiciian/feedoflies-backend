import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SocketService } from './socket.service';

@WebSocketGateway({
  cors: {
    origin: [
      process.env.SOCKET_CORS_ORIGIN || 'http://localhost:3000',
      'https://*.lovable.app',
      'https://preview.lovable.app',
      'http://localhost:3000',
      'http://localhost:5173',
    ],
    credentials: true,
  },
  namespace: '/',
})
export class SocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(SocketGateway.name);

  constructor(
    private readonly socketService: SocketService,
    private readonly jwtService: JwtService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token || client.handshake.headers?.authorization?.replace('Bearer ', '');
      
      if (!token) {
        this.logger.warn(`Client ${client.id} connected without token`);
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token);
      const userId = payload.sub;

      // Store user info in socket
      client.data.userId = userId;
      client.data.userHandle = payload.handle;

      this.logger.log(`User ${userId} connected with socket ${client.id}`);
      
      // Join user to their personal room
      await client.join(`user:${userId}`);
      
      // Notify user of successful connection
      client.emit('connected', { userId, socketId: client.id });
    } catch (error) {
      this.logger.error(`Authentication failed for socket ${client.id}:`, error);
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (userId) {
      this.logger.log(`User ${userId} disconnected from socket ${client.id}`);
      
      // Leave all rooms
      const rooms = Array.from(client.rooms);
      for (const room of rooms) {
        await client.leave(room);
      }
    }
  }

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const userId = client.data.userId;
    if (!userId) {
      client.emit('error', { message: 'Not authenticated' });
      return;
    }

    const { roomId } = data;
    await client.join(roomId);
    
    this.logger.log(`User ${userId} joined room ${roomId}`);
    client.emit('joined_room', { roomId });
    
    // Notify others in the room
    client.to(roomId).emit('user_joined', { 
      userId, 
      userHandle: client.data.userHandle 
    });
  }

  @SubscribeMessage('leave_room')
  async handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const userId = client.data.userId;
    if (!userId) {
      client.emit('error', { message: 'Not authenticated' });
      return;
    }

    const { roomId } = data;
    await client.leave(roomId);
    
    this.logger.log(`User ${userId} left room ${roomId}`);
    client.emit('left_room', { roomId });
    
    // Notify others in the room
    client.to(roomId).emit('user_left', { 
      userId, 
      userHandle: client.data.userHandle 
    });
  }

  @SubscribeMessage('battle_guess')
  async handleBattleGuess(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { battleId: string; feedItemId: string; answer: string; latencyMs: number },
  ) {
    const userId = client.data.userId;
    if (!userId) {
      client.emit('error', { message: 'Not authenticated' });
      return;
    }

    // Forward to battle service for processing
    this.socketService.handleBattleGuess(userId, data);
  }

  // Helper methods for other services to emit events
  emitToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  emitToRoom(roomId: string, event: string, data: any) {
    this.server.to(roomId).emit(event, data);
  }

  emitToAll(event: string, data: any) {
    this.server.emit(event, data);
  }
}
