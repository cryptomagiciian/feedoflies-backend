import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { SocketService } from '../../common/socket/socket.service';
import { ScoringService } from '../guessing/scoring.service';
import { StatsService } from '../users/stats.service';
import { InventoryService } from '../users/inventory.service';
import { FeedService } from '../feed/feed.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { CreateBattleDto, JoinBattleDto, BattleGuessDto, BattleDto, BattleStateDto, BattleResultDto } from './dto/battles.dto';
import { TruthType } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class BattlesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly socketService: SocketService,
    private readonly scoringService: ScoringService,
    private readonly statsService: StatsService,
    private readonly inventoryService: InventoryService,
    private readonly feedService: FeedService,
    @InjectQueue('battle-settlement') private battleQueue: Queue,
  ) {}

  async createBattle(creatorId: string, createBattleDto: CreateBattleDto): Promise<BattleDto> {
    const { opponentId, stake = 0, rounds = 5 } = createBattleDto;

    if (creatorId === opponentId) {
      throw new BadRequestException('Cannot battle yourself');
    }

    // Check if opponent exists
    const opponent = await this.prisma.user.findUnique({
      where: { id: opponentId },
    });

    if (!opponent) {
      throw new NotFoundException('Opponent not found');
    }

    // Check if user has enough tokens for stake
    if (stake > 0) {
      const hasEnoughTokens = await this.inventoryService.hasEnoughTokens(creatorId, stake);
      if (!hasEnoughTokens) {
        throw new BadRequestException('Insufficient tokens for stake');
      }
    }

    // Create battle
    const battle = await this.prisma.battle.create({
      data: {
        aId: creatorId,
        bId: opponentId,
        stake,
        status: 'pending',
      },
    });

    // Hold tokens in escrow
    if (stake > 0) {
      await this.inventoryService.removeTokens(creatorId, stake);
    }

    // Get battle with player details
    const battleWithPlayers = await this.getBattleWithPlayers(battle.id);

    return battleWithPlayers;
  }

  async joinBattle(battleId: string, userId: string, joinBattleDto: JoinBattleDto): Promise<BattleDto> {
    const { stake = 0 } = joinBattleDto;

    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
    });

    if (!battle) {
      throw new NotFoundException('Battle not found');
    }

    if (battle.status !== 'pending') {
      throw new BadRequestException('Battle is not available to join');
    }

    if (battle.bId !== userId) {
      throw new ForbiddenException('You are not invited to this battle');
    }

    if (battle.stake !== stake) {
      throw new BadRequestException('Stake amount does not match battle stake');
    }

    // Check if user has enough tokens for stake
    if (stake > 0) {
      const hasEnoughTokens = await this.inventoryService.hasEnoughTokens(userId, stake);
      if (!hasEnoughTokens) {
        throw new BadRequestException('Insufficient tokens for stake');
      }
    }

    // Hold tokens in escrow
    if (stake > 0) {
      await this.inventoryService.removeTokens(userId, stake);
    }

    // Update battle status to ready
    const updatedBattle = await this.prisma.battle.update({
      where: { id: battleId },
      data: { status: 'ready' },
    });

    return this.getBattleWithPlayers(updatedBattle.id);
  }

  async startBattle(battleId: string, userId: string): Promise<BattleStateDto> {
    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
    });

    if (!battle) {
      throw new NotFoundException('Battle not found');
    }

    if (battle.aId !== userId && battle.bId !== userId) {
      throw new ForbiddenException('You are not a participant in this battle');
    }

    if (battle.status !== 'ready') {
      throw new BadRequestException('Battle is not ready to start');
    }

    // Update battle status and start time
    const updatedBattle = await this.prisma.battle.update({
      where: { id: battleId },
      data: {
        status: 'active',
        startedAt: new Date(),
      },
    });

    // Initialize battle state in Redis
    await this.initializeBattleState(battleId);

    // Get first feed item
    const feedItems = await this.feedService.getRandomItems(1);
    if (feedItems.length === 0) {
      throw new BadRequestException('No feed items available for battle');
    }

    const currentItem = feedItems[0];
    await this.setCurrentBattleItem(battleId, currentItem);

    // Emit battle started event
    this.socketService.emitBattleState(battleId, {
      status: 'active',
      currentRound: 1,
      totalRounds: 5,
      secondsLeft: 7,
      aScore: 0,
      bScore: 0,
      currentItem,
    });

    return this.getBattleState(battleId, userId);
  }

  async makeBattleGuess(battleId: string, userId: string, battleGuessDto: BattleGuessDto): Promise<any> {
    const { feedItemId, answer, latencyMs, roundToken } = battleGuessDto;

    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
    });

    if (!battle) {
      throw new NotFoundException('Battle not found');
    }

    if (battle.aId !== userId && battle.bId !== userId) {
      throw new ForbiddenException('You are not a participant in this battle');
    }

    if (battle.status !== 'active') {
      throw new BadRequestException('Battle is not active');
    }

    // Validate round token
    const isValidToken = await this.validateBattleRoundToken(battleId, userId, roundToken);
    if (!isValidToken) {
      throw new BadRequestException('Invalid or expired round token');
    }

    // Check if user already guessed this round
    const roundKey = `battle:${battleId}:round:${await this.getCurrentRound(battleId)}`;
    const hasGuessed = await this.redis.sismember(`${roundKey}:guessed`, userId);
    if (hasGuessed) {
      throw new ConflictException('Already guessed this round');
    }

    // Get feed item
    const feedItem = await this.prisma.feedItem.findUnique({
      where: { id: feedItemId },
    });

    if (!feedItem) {
      throw new NotFoundException('Feed item not found');
    }

    // Check if answer is correct
    const isCorrect = answer === feedItem.truth;

    // Calculate score
    const currentStreak = await this.redis.get(`battle:${battleId}:streak:${userId}`) || '0';
    const scoreResult = this.scoringService.calculateScore({
      isCorrect,
      latencyMs,
      difficulty: feedItem.difficulty,
      currentStreak: parseInt(currentStreak),
    });

    // Update battle score
    const playerKey = battle.aId === userId ? 'a' : 'b';
    await this.redis.incr(`battle:${battleId}:${playerKey}Score`);
    await this.redis.incr(`battle:${battleId}:${playerKey}Score`);
    await this.redis.incr(`battle:${battleId}:${playerKey}Score`);
    // Add the actual score
    for (let i = 0; i < scoreResult.xpGained; i++) {
      await this.redis.incr(`battle:${battleId}:${playerKey}Score`);
    }

    // Update streak
    if (isCorrect) {
      await this.redis.incr(`battle:${battleId}:streak:${userId}`);
    } else {
      await this.redis.del(`battle:${battleId}:streak:${userId}`);
    }

    // Mark user as guessed this round
    await this.redis.sadd(`${roundKey}:guessed`, userId);

    // Store guess result
    await this.redis.hset(`${roundKey}:results`, userId, JSON.stringify({
      answer,
      isCorrect,
      latencyMs,
      score: scoreResult.xpGained,
    }));

    // Check if both players have guessed
    const guessedCount = await this.redis.scard(`${roundKey}:guessed`);
    if (guessedCount >= 2) {
      // End current round
      await this.endBattleRound(battleId);
    }

    // Emit guess result
    this.socketService.emitBattleGuess(battleId, {
      userId,
      answer,
      isCorrect,
      score: scoreResult.xpGained,
      latencyMs,
    });

    return {
      isCorrect,
      score: scoreResult.xpGained,
      explanation: await this.generateExplanation(feedItem, isCorrect),
    };
  }

  async getBattle(battleId: string, userId: string): Promise<BattleDto> {
    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
    });

    if (!battle) {
      throw new NotFoundException('Battle not found');
    }

    if (battle.aId !== userId && battle.bId !== userId) {
      throw new ForbiddenException('You are not a participant in this battle');
    }

    return this.getBattleWithPlayers(battleId);
  }

  async getBattleState(battleId: string, userId: string): Promise<BattleStateDto> {
    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
    });

    if (!battle) {
      throw new NotFoundException('Battle not found');
    }

    if (battle.aId !== userId && battle.bId !== userId) {
      throw new ForbiddenException('You are not a participant in this battle');
    }

    const currentRound = await this.getCurrentRound(battleId);
    const aScore = await this.redis.get(`battle:${battleId}:aScore`) || '0';
    const bScore = await this.redis.get(`battle:${battleId}:bScore`) || '0';
    const currentItem = await this.getCurrentBattleItem(battleId);
    const roundResults = await this.getRoundResults(battleId, currentRound);

    return {
      battleId,
      status: battle.status,
      currentRound,
      totalRounds: 5,
      secondsLeft: 7, // This would be calculated based on round start time
      aScore: parseInt(aScore),
      bScore: parseInt(bScore),
      currentItem,
      roundResults,
    };
  }

  async getActiveBattles(limit: number = 20): Promise<BattleDto[]> {
    const battles = await this.prisma.battle.findMany({
      where: {
        status: { in: ['pending', 'ready', 'active'] },
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    const battlesWithPlayers = await Promise.all(
      battles.map(battle => this.getBattleWithPlayers(battle.id))
    );

    return battlesWithPlayers;
  }

  async getBattleHistory(userId: string, limit: number = 20): Promise<BattleDto[]> {
    const battles = await this.prisma.battle.findMany({
      where: {
        OR: [{ aId: userId }, { bId: userId }],
        status: 'settled',
      },
      take: limit,
      orderBy: { endedAt: 'desc' },
    });

    const battlesWithPlayers = await Promise.all(
      battles.map(battle => this.getBattleWithPlayers(battle.id))
    );

    return battlesWithPlayers;
  }

  async cancelBattle(battleId: string, userId: string): Promise<{ message: string }> {
    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
    });

    if (!battle) {
      throw new NotFoundException('Battle not found');
    }

    if (battle.aId !== userId) {
      throw new ForbiddenException('Only the battle creator can cancel the battle');
    }

    if (battle.status === 'settled') {
      throw new BadRequestException('Cannot cancel a settled battle');
    }

    // Return staked tokens
    if (battle.stake > 0) {
      await this.inventoryService.addTokens(battle.aId, battle.stake);
      if (battle.bId && battle.status === 'ready') {
        await this.inventoryService.addTokens(battle.bId, battle.stake);
      }
    }

    // Update battle status
    await this.prisma.battle.update({
      where: { id: battleId },
      data: { status: 'canceled' },
    });

    // Clean up Redis data
    await this.cleanupBattleData(battleId);

    return { message: 'Battle cancelled successfully' };
  }

  private async getBattleWithPlayers(battleId: string): Promise<BattleDto> {
    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
      include: {
        a: { select: { id: true, handle: true, avatarUrl: true } },
        b: { select: { id: true, handle: true, avatarUrl: true } },
      },
    });

    if (!battle) {
      throw new NotFoundException('Battle not found');
    }

    return {
      id: battle.id,
      aId: battle.aId,
      bId: battle.bId,
      stake: battle.stake,
      status: battle.status,
      createdAt: battle.createdAt,
      startedAt: battle.startedAt,
      endedAt: battle.endedAt,
      aScore: battle.aScore,
      bScore: battle.bScore,
      winnerId: battle.winnerId,
      playerA: battle.a,
      playerB: battle.b,
    };
  }

  private async initializeBattleState(battleId: string): Promise<void> {
    await this.redis.set(`battle:${battleId}:currentRound`, '1');
    await this.redis.set(`battle:${battleId}:aScore`, '0');
    await this.redis.set(`battle:${battleId}:bScore`, '0');
  }

  private async getCurrentRound(battleId: string): Promise<number> {
    const round = await this.redis.get(`battle:${battleId}:currentRound`);
    return round ? parseInt(round) : 1;
  }

  private async setCurrentBattleItem(battleId: string, item: any): Promise<void> {
    await this.redis.set(`battle:${battleId}:currentItem`, JSON.stringify(item), 60);
  }

  private async getCurrentBattleItem(battleId: string): Promise<any> {
    const item = await this.redis.get(`battle:${battleId}:currentItem`);
    return item ? JSON.parse(item) : null;
  }

  private async getRoundResults(battleId: string, round: number): Promise<any[]> {
    const results = await this.redis.hgetall(`battle:${battleId}:round:${round}:results`);
    return Object.entries(results).map(([userId, data]) => ({
      userId,
      ...JSON.parse(data),
    }));
  }

  private async endBattleRound(battleId: string): Promise<void> {
    const currentRound = await this.getCurrentRound(battleId);
    
    if (currentRound >= 5) {
      // End battle
      await this.endBattle(battleId);
    } else {
      // Move to next round
      await this.redis.set(`battle:${battleId}:currentRound`, (currentRound + 1).toString());
      
      // Get next feed item
      const feedItems = await this.feedService.getRandomItems(1);
      if (feedItems.length > 0) {
        await this.setCurrentBattleItem(battleId, feedItems[0]);
      }
    }
  }

  private async endBattle(battleId: string): Promise<void> {
    const battle = await this.prisma.battle.findUnique({
      where: { id: battleId },
    });

    if (!battle) return;

    const aScore = parseInt(await this.redis.get(`battle:${battleId}:aScore`) || '0');
    const bScore = parseInt(await this.redis.get(`battle:${battleId}:bScore`) || '0');
    
    const winnerId = aScore > bScore ? battle.aId : bScore > aScore ? battle.bId : null;

    // Update battle in database
    await this.prisma.battle.update({
      where: { id: battleId },
      data: {
        status: 'settled',
        endedAt: new Date(),
        aScore,
        bScore,
        winnerId,
      },
    });

    // Queue settlement job
    await this.battleQueue.add('settle-battle', {
      battleId,
      winnerId,
      aScore,
      bScore,
      stake: battle.stake,
    });

    // Emit battle result
    this.socketService.emitBattleResult(battleId, {
      battleId,
      winnerId,
      finalScores: { aScore, bScore },
    });

    // Clean up Redis data
    await this.cleanupBattleData(battleId);
  }

  private async cleanupBattleData(battleId: string): Promise<void> {
    const keys = await this.redis.getClient().keys(`battle:${battleId}:*`);
    if (keys.length > 0) {
      await this.redis.getClient().del(...keys);
    }
  }

  private async validateBattleRoundToken(battleId: string, userId: string, roundToken: string): Promise<boolean> {
    const tokenData = await this.redis.get(`battle_round_token:${battleId}:${userId}`);
    
    if (!tokenData) {
      return false;
    }

    const parsed = JSON.parse(tokenData);
    return parsed.token === roundToken && parsed.expiresAt > Date.now();
  }

  private async generateExplanation(feedItem: any, isCorrect: boolean): Promise<string> {
    if (isCorrect) {
      if (feedItem.truth === 'REAL') {
        return `Correct! This ${feedItem.type.toLowerCase()} is real.`;
      } else {
        return `Correct! This ${feedItem.type.toLowerCase()} is fake.`;
      }
    } else {
      if (feedItem.truth === 'REAL') {
        return `Incorrect. This ${feedItem.type.toLowerCase()} is actually real.`;
      } else {
        return `Incorrect. This ${feedItem.type.toLowerCase()} is actually fake.`;
      }
    }
  }
}
