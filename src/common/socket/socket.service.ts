import { Injectable, Logger } from '@nestjs/common';
import { SocketGateway } from './socket.gateway';

@Injectable()
export class SocketService {
  private readonly logger = new Logger(SocketService.name);

  constructor(private readonly socketGateway: SocketGateway) {}

  // Battle-related events
  emitBattleState(battleId: string, state: any) {
    this.socketGateway.emitToRoom(`battle:${battleId}`, 'battle:state', state);
  }

  emitBattleGuess(battleId: string, guess: any) {
    this.socketGateway.emitToRoom(`battle:${battleId}`, 'battle:guess', guess);
  }

  emitBattleResult(battleId: string, result: any) {
    this.socketGateway.emitToRoom(`battle:${battleId}`, 'battle:result', result);
  }

  // Creator room events
  emitRoomFeed(roomId: string, feedItem: any) {
    this.socketGateway.emitToRoom(`room:${roomId}`, 'room:feed', feedItem);
  }

  emitRoomLock(roomId: string, lockData: any) {
    this.socketGateway.emitToRoom(`room:${roomId}`, 'room:lock', lockData);
  }

  // Daily drop events
  emitDropLeaderboard(leaderboard: any) {
    this.socketGateway.emitToAll('drop:leaderboard', leaderboard);
  }

  emitDropStart(dropData: any) {
    this.socketGateway.emitToAll('drop:start', dropData);
  }

  emitDropEnd(dropData: any) {
    this.socketGateway.emitToAll('drop:end', dropData);
  }

  // User-specific events
  emitUserStreakUpdate(userId: string, streak: number) {
    this.socketGateway.emitToUser(userId, 'user:streak_update', { streak });
  }

  emitUserXpUpdate(userId: string, xp: number) {
    this.socketGateway.emitToUser(userId, 'user:xp_update', { xp });
  }

  emitUserLootBox(userId: string, lootBox: any) {
    this.socketGateway.emitToUser(userId, 'user:loot_box', lootBox);
  }

  // Handle battle guess from socket
  handleBattleGuess(userId: string, guessData: any) {
    this.logger.log(`Processing battle guess from user ${userId}:`, guessData);
    // This will be called by the battles service
  }

  // Room management
  async joinBattleRoom(userId: string, battleId: string) {
    // This will be implemented when we have the battles service
    this.logger.log(`User ${userId} joining battle room ${battleId}`);
  }

  async leaveBattleRoom(userId: string, battleId: string) {
    this.logger.log(`User ${userId} leaving battle room ${battleId}`);
  }

  async joinCreatorRoom(userId: string, roomId: string) {
    this.logger.log(`User ${userId} joining creator room ${roomId}`);
  }

  async leaveCreatorRoom(userId: string, roomId: string) {
    this.logger.log(`User ${userId} leaving creator room ${roomId}`);
  }
}
