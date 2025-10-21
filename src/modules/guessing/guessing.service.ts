import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { ScoringService } from './scoring.service';
import { StreaksService } from './streaks.service';
import { StatsService } from '../users/stats.service';
import { FeedService } from '../feed/feed.service';
import { MakeGuessDto, GuessResponseDto, GuessTokenDto } from './dto/guessing.dto';
import { TruthType } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class GuessingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly scoringService: ScoringService,
    private readonly streaksService: StreaksService,
    private readonly statsService: StatsService,
    private readonly feedService: FeedService,
  ) {}

  async makeGuess(userId: string, makeGuessDto: MakeGuessDto): Promise<GuessResponseDto> {
    const { feedItemId, answer, mode, clientLatencyMs, roundToken } = makeGuessDto;

    // Validate round token
    const isValidToken = await this.validateRoundToken(userId, feedItemId, roundToken);
    if (!isValidToken) {
      throw new BadRequestException('Invalid or expired round token');
    }

    // Check if user already guessed this item in this mode
    const existingGuess = await this.prisma.guess.findUnique({
      where: {
        userId_feedItemId_mode: {
          userId,
          feedItemId,
          mode,
        },
      },
    });

    if (existingGuess) {
      throw new ConflictException('Already guessed this item in this mode');
    }

    // Get feed item
    const feedItem = await this.prisma.feedItem.findUnique({
      where: { id: feedItemId },
    });

    if (!feedItem) {
      throw new NotFoundException('Feed item not found');
    }

    if (feedItem.truth === 'PENDING') {
      throw new BadRequestException('Item is still pending verification');
    }

    // Check if answer is correct
    const isCorrect = answer === feedItem.truth;

    // Calculate score
    const scoreResult = this.scoringService.calculateScore({
      isCorrect,
      latencyMs: clientLatencyMs,
      difficulty: feedItem.difficulty,
      currentStreak: await this.streaksService.getCurrentStreak(userId),
    });

    // Update streak
    const newStreak = await this.streaksService.updateStreak(userId, isCorrect);

    // Create guess record
    const guess = await this.prisma.guess.create({
      data: {
        userId,
        feedItemId,
        answer,
        isCorrect,
        latencyMs: clientLatencyMs,
        mode,
        xpGained: scoreResult.xpGained,
      },
    });

    // Update user stats
    await this.statsService.updateGuessStats(userId, isCorrect, scoreResult.xpGained);

    // Update feed item stats
    await this.feedService.updateGuessStats(feedItemId, isCorrect);

    // Check if user is eligible for loot box roll
    const lootRollEligible = await this.checkLootBoxEligibility(userId, isCorrect);

    // Generate explanation
    const explanation = await this.generateExplanation(feedItem, isCorrect);

    // Invalidate round token
    await this.redis.del(`round_token:${userId}:${feedItemId}`);

    return {
      isCorrect,
      explanation,
      streak: newStreak,
      xpGained: scoreResult.xpGained,
      multiplier: scoreResult.multiplier,
      lootRollEligible,
      basePoints: scoreResult.basePoints,
      speedMultiplier: scoreResult.speedMultiplier,
      streakMultiplier: scoreResult.streakMultiplier,
      scoreBreakdown: scoreResult.scoreBreakdown,
    };
  }

  async generateGuessToken(userId: string, feedItemId: string): Promise<GuessTokenDto> {
    // Check if user already has a valid token for this item
    const existingToken = await this.redis.get(`round_token:${userId}:${feedItemId}`);
    if (existingToken) {
      const tokenData = JSON.parse(existingToken);
      return {
        token: tokenData.token,
        expiresAt: tokenData.expiresAt,
        feedItemId,
      };
    }

    // Generate new token
    const token = uuidv4();
    const expiresAt = Date.now() + (7 * 60 * 1000); // 7 minutes (slightly less than 7 seconds game time)

    const tokenData = {
      token,
      expiresAt,
      feedItemId,
      userId,
    };

    // Store token in Redis
    await this.redis.set(`round_token:${userId}:${feedItemId}`, JSON.stringify(tokenData), 7 * 60);

    return {
      token,
      expiresAt,
      feedItemId,
    };
  }

  async validateGuessToken(userId: string, feedItemId: string): Promise<{ valid: boolean; token?: string }> {
    const tokenData = await this.redis.get(`round_token:${userId}:${feedItemId}`);
    
    if (!tokenData) {
      return { valid: false };
    }

    const parsed = JSON.parse(tokenData);
    
    if (parsed.expiresAt < Date.now()) {
      await this.redis.del(`round_token:${userId}:${feedItemId}`);
      return { valid: false };
    }

    return { valid: true, token: parsed.token };
  }

  private async validateRoundToken(userId: string, feedItemId: string, roundToken: string): Promise<boolean> {
    const tokenData = await this.redis.get(`round_token:${userId}:${feedItemId}`);
    
    if (!tokenData) {
      return false;
    }

    const parsed = JSON.parse(tokenData);
    
    if (parsed.expiresAt < Date.now()) {
      await this.redis.del(`round_token:${userId}:${feedItemId}`);
      return false;
    }

    return parsed.token === roundToken;
  }

  private async checkLootBoxEligibility(userId: string, isCorrect: boolean): Promise<boolean> {
    if (!isCorrect) {
      return false;
    }

    // Check if user has made enough correct guesses for a loot box
    const stats = await this.statsService.getStats(userId);
    const correctGuesses = stats.correctGuesses;
    
    // Every 10 correct guesses, user is eligible for a loot box
    return correctGuesses > 0 && correctGuesses % 10 === 0;
  }

  private async generateExplanation(feedItem: any, isCorrect: boolean): Promise<string> {
    if (isCorrect) {
      if (feedItem.truth === 'REAL') {
        return `Correct! This ${feedItem.type.toLowerCase()} is real. ${feedItem.sourceUrl ? 'You can verify it at the source.' : 'This has been fact-checked and verified.'}`;
      } else {
        return `Correct! This ${feedItem.type.toLowerCase()} is fake. It was created as part of our fake content collection for the game.`;
      }
    } else {
      if (feedItem.truth === 'REAL') {
        return `Incorrect. This ${feedItem.type.toLowerCase()} is actually real. ${feedItem.sourceUrl ? 'You can verify it at the source.' : 'This has been fact-checked and verified.'}`;
      } else {
        return `Incorrect. This ${feedItem.type.toLowerCase()} is actually fake. It was created as part of our fake content collection for the game.`;
      }
    }
  }

  async getUserGuesses(userId: string, limit: number = 20) {
    return this.prisma.guess.findMany({
      where: { userId },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        feedItem: {
          select: {
            id: true,
            type: true,
            title: true,
            text: true,
            truth: true,
            difficulty: true,
          },
        },
      },
    });
  }

  async getGuessStats(userId: string) {
    const [totalGuesses, correctGuesses, averageLatency, modeStats] = await Promise.all([
      this.prisma.guess.count({ where: { userId } }),
      this.prisma.guess.count({ where: { userId, isCorrect: true } }),
      this.prisma.guess.aggregate({
        where: { userId },
        _avg: { latencyMs: true },
      }),
      this.prisma.guess.groupBy({
        by: ['mode'],
        where: { userId },
        _count: { mode: true },
        _avg: { isCorrect: true },
      }),
    ]);

    const accuracy = totalGuesses > 0 ? (correctGuesses / totalGuesses) * 100 : 0;

    return {
      totalGuesses,
      correctGuesses,
      accuracy: Math.round(accuracy * 100) / 100,
      averageLatency: Math.round(averageLatency._avg.latencyMs || 0),
      modeStats: modeStats.map(stat => ({
        mode: stat.mode,
        count: stat._count.mode,
        accuracy: Math.round((stat._avg.isCorrect || 0) * 100 * 100) / 100,
      })),
    };
  }
}
