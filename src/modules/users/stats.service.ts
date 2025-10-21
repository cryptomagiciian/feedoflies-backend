import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { UpdateStatsDto } from './dto/users.dto';

@Injectable()
export class StatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getStats(userId: string) {
    const stats = await this.prisma.userStats.findUnique({
      where: { userId },
    });

    if (!stats) {
      throw new NotFoundException('User stats not found');
    }

    // Get current streak from Redis (more accurate for real-time)
    const currentStreak = await this.getCurrentStreak(userId);

    return {
      ...stats,
      currentStreak,
    };
  }

  async updateStats(userId: string, updateStatsDto: UpdateStatsDto) {
    const { region } = updateStatsDto;

    const stats = await this.prisma.userStats.upsert({
      where: { userId },
      update: {
        ...(region && { region }),
      },
      create: {
        userId,
        ...(region && { region }),
      },
    });

    return stats;
  }

  async updateGuessStats(userId: string, isCorrect: boolean, xpGained: number) {
    const stats = await this.prisma.userStats.findUnique({
      where: { userId },
    });

    if (!stats) {
      throw new NotFoundException('User stats not found');
    }

    const newTotalGuesses = stats.totalGuesses + 1;
    const newCorrectGuesses = stats.correctGuesses + (isCorrect ? 1 : 0);
    const newXp = stats.xp + xpGained;

    // Update streak
    let newCurrentStreak: number;
    let newBestStreak = stats.bestStreak;

    if (isCorrect) {
      newCurrentStreak = stats.currentStreak + 1;
      if (newCurrentStreak > newBestStreak) {
        newBestStreak = newCurrentStreak;
      }
    } else {
      newCurrentStreak = 0;
    }

    // Update Redis streak
    await this.updateCurrentStreak(userId, newCurrentStreak);

    const updatedStats = await this.prisma.userStats.update({
      where: { userId },
      data: {
        totalGuesses: newTotalGuesses,
        correctGuesses: newCorrectGuesses,
        currentStreak: newCurrentStreak,
        bestStreak: newBestStreak,
        xp: newXp,
        lastPlayedAt: new Date(),
      },
    });

    return updatedStats;
  }

  async updateElo(userId: string, eloChange: number) {
    const stats = await this.prisma.userStats.findUnique({
      where: { userId },
    });

    if (!stats) {
      throw new NotFoundException('User stats not found');
    }

    const newElo = Math.max(0, stats.elo + eloChange);

    return this.prisma.userStats.update({
      where: { userId },
      data: { elo: newElo },
    });
  }

  async getLeaderboard(type: 'xp' | 'streak' | 'elo' = 'xp', limit: number = 100) {
    const orderBy = type === 'streak' ? 'bestStreak' : type;

    const stats = await this.prisma.userStats.findMany({
      orderBy: { [orderBy]: 'desc' },
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            handle: true,
            avatarUrl: true,
          },
        },
      },
    });

    const totalUsers = await this.prisma.userStats.count();

    const entries = stats.map((stat, index) => ({
      userId: stat.userId,
      handle: stat.user.handle,
      avatarUrl: stat.user.avatarUrl,
      score: stat[orderBy],
      rank: index + 1,
    }));

    return {
      type,
      entries,
      totalUsers,
    };
  }

  async getCurrentStreak(userId: string): Promise<number> {
    const streak = await this.redis.get(`streak:${userId}`);
    return streak ? parseInt(streak) : 0;
  }

  async updateCurrentStreak(userId: string, streak: number): Promise<void> {
    if (streak > 0) {
      await this.redis.set(`streak:${userId}`, streak.toString(), 24 * 60 * 60); // 24 hours
    } else {
      await this.redis.del(`streak:${userId}`);
    }
  }

  async resetDailyStreaks(): Promise<void> {
    // This would be called by a cron job to reset streaks daily
    const keys = await this.redis.getClient().keys('streak:*');
    if (keys.length > 0) {
      await this.redis.getClient().del(...keys);
    }
  }

  async getUserRank(userId: string, type: 'xp' | 'streak' | 'elo' = 'xp'): Promise<number> {
    const stats = await this.prisma.userStats.findUnique({
      where: { userId },
    });

    if (!stats) {
      return 0;
    }

    const orderBy = type === 'streak' ? 'bestStreak' : type;
    const betterCount = await this.prisma.userStats.count({
      where: {
        [orderBy]: { gt: stats[orderBy] },
      },
    });

    return betterCount + 1;
  }

  async getStatsDistribution() {
    const [totalUsers, avgXp, avgElo, avgStreak] = await Promise.all([
      this.prisma.userStats.count(),
      this.prisma.userStats.aggregate({
        _avg: { xp: true },
      }),
      this.prisma.userStats.aggregate({
        _avg: { elo: true },
      }),
      this.prisma.userStats.aggregate({
        _avg: { bestStreak: true },
      }),
    ]);

    return {
      totalUsers,
      averageXp: Math.round(avgXp._avg.xp || 0),
      averageElo: Math.round(avgElo._avg.elo || 0),
      averageStreak: Math.round(avgStreak._avg.bestStreak || 0),
    };
  }
}
