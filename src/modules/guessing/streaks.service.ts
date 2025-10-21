import { Injectable } from '@nestjs/common';
import { RedisService } from '../../common/redis/redis.service';
import { PrismaService } from '../../common/database/prisma.service';

@Injectable()
export class StreaksService {
  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  async getCurrentStreak(userId: string): Promise<number> {
    const streak = await this.redis.get(`streak:${userId}`);
    return streak ? parseInt(streak) : 0;
  }

  async updateStreak(userId: string, isCorrect: boolean): Promise<number> {
    const currentStreak = await this.getCurrentStreak(userId);
    
    let newStreak: number;
    if (isCorrect) {
      newStreak = currentStreak + 1;
    } else {
      newStreak = 0;
    }

    // Update Redis
    if (newStreak > 0) {
      await this.redis.set(`streak:${userId}`, newStreak.toString(), 24 * 60 * 60); // 24 hours
    } else {
      await this.redis.del(`streak:${userId}`);
    }

    // Update database stats
    await this.updateBestStreak(userId, newStreak);

    return newStreak;
  }

  async resetStreak(userId: string): Promise<void> {
    await this.redis.del(`streak:${userId}`);
  }

  async getBestStreak(userId: string): Promise<number> {
    const stats = await this.prisma.userStats.findUnique({
      where: { userId },
      select: { bestStreak: true },
    });

    return stats?.bestStreak || 0;
  }

  async updateBestStreak(userId: string, currentStreak: number): Promise<void> {
    const stats = await this.prisma.userStats.findUnique({
      where: { userId },
    });

    if (!stats) {
      return;
    }

    if (currentStreak > stats.bestStreak) {
      await this.prisma.userStats.update({
        where: { userId },
        data: { bestStreak: currentStreak },
      });
    }
  }

  async getStreakLeaderboard(limit: number = 100): Promise<Array<{ userId: string; streak: number; rank: number }>> {
    const stats = await this.prisma.userStats.findMany({
      orderBy: { bestStreak: 'desc' },
      take: limit,
      select: {
        userId: true,
        bestStreak: true,
      },
    });

    return stats.map((stat, index) => ({
      userId: stat.userId,
      streak: stat.bestStreak,
      rank: index + 1,
    }));
  }

  async getStreakMilestones(userId: string): Promise<Array<{ milestone: number; achieved: boolean; achievedAt?: Date }>> {
    const bestStreak = await this.getBestStreak(userId);
    const milestones = [1, 5, 10, 20, 50, 100];

    return milestones.map(milestone => ({
      milestone,
      achieved: bestStreak >= milestone,
      achievedAt: bestStreak >= milestone ? new Date() : undefined, // In real implementation, store actual achievement dates
    }));
  }

  async getStreakStats(userId: string): Promise<{
    currentStreak: number;
    bestStreak: number;
    totalStreaks: number;
    averageStreak: number;
  }> {
    const [currentStreak, bestStreak, guessHistory] = await Promise.all([
      this.getCurrentStreak(userId),
      this.getBestStreak(userId),
      this.getStreakHistory(userId),
    ]);

    const streaks = this.calculateStreakHistory(guessHistory);
    const totalStreaks = streaks.length;
    const averageStreak = totalStreaks > 0 ? streaks.reduce((sum, streak) => sum + streak, 0) / totalStreaks : 0;

    return {
      currentStreak,
      bestStreak,
      totalStreaks,
      averageStreak: Math.round(averageStreak * 100) / 100,
    };
  }

  private async getStreakHistory(userId: string): Promise<Array<{ isCorrect: boolean; createdAt: Date }>> {
    return this.prisma.guess.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        isCorrect: true,
        createdAt: true,
      },
    });
  }

  private calculateStreakHistory(guesses: Array<{ isCorrect: boolean; createdAt: Date }>): number[] {
    const streaks: number[] = [];
    let currentStreak = 0;

    for (const guess of guesses) {
      if (guess.isCorrect) {
        currentStreak++;
      } else {
        if (currentStreak > 0) {
          streaks.push(currentStreak);
        }
        currentStreak = 0;
      }
    }

    // Don't forget the last streak if it ended with correct guesses
    if (currentStreak > 0) {
      streaks.push(currentStreak);
    }

    return streaks;
  }

  async resetAllStreaks(): Promise<void> {
    // This would be called by a cron job to reset streaks daily
    const keys = await this.redis.getClient().keys('streak:*');
    if (keys.length > 0) {
      await this.redis.getClient().del(...keys);
    }
  }

  async getStreakDistribution(): Promise<Record<number, number>> {
    const stats = await this.prisma.userStats.findMany({
      select: { bestStreak: true },
    });

    const distribution: Record<number, number> = {};
    
    for (const stat of stats) {
      const range = Math.floor(stat.bestStreak / 5) * 5; // Group by 5s
      distribution[range] = (distribution[range] || 0) + 1;
    }

    return distribution;
  }
}
