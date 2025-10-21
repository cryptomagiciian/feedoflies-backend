import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getDashboard() {
    const [
      totalUsers,
      totalFeedItems,
      totalBattles,
      totalGuesses,
      pendingModeration,
      activeBattles,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.feedItem.count(),
      this.prisma.battle.count(),
      this.prisma.guess.count(),
      this.prisma.feedItem.count({ where: { truth: 'PENDING' } }),
      this.prisma.battle.count({ where: { status: 'active' } }),
    ]);

    return {
      totalUsers,
      totalFeedItems,
      totalBattles,
      totalGuesses,
      pendingModeration,
      activeBattles,
      systemHealth: 'healthy',
      lastUpdated: new Date(),
    };
  }

  async getUsers(limit: number = 50, offset: number = 0) {
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          stats: true,
          inventory: true,
        },
      }),
      this.prisma.user.count(),
    ]);

    return {
      users,
      total,
      limit,
      offset,
    };
  }

  async getFeedItems(limit: number = 50, offset: number = 0) {
    const [items, total] = await Promise.all([
      this.prisma.feedItem.findMany({
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          verification: true,
        },
      }),
      this.prisma.feedItem.count(),
    ]);

    return {
      items,
      total,
      limit,
      offset,
    };
  }

  async getBattles(limit: number = 50, offset: number = 0) {
    const [battles, total] = await Promise.all([
      this.prisma.battle.findMany({
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          a: { select: { id: true, handle: true } },
          b: { select: { id: true, handle: true } },
        },
      }),
      this.prisma.battle.count(),
    ]);

    return {
      battles,
      total,
      limit,
      offset,
    };
  }

  async getAnalytics() {
    const [
      userGrowth,
      feedItemStats,
      battleStats,
      guessStats,
    ] = await Promise.all([
      this.getUserGrowth(),
      this.getFeedItemStats(),
      this.getBattleStats(),
      this.getGuessStats(),
    ]);

    return {
      userGrowth,
      feedItemStats,
      battleStats,
      guessStats,
    };
  }

  async updateFeatureFlags(flags: Record<string, boolean>) {
    // Store feature flags in Redis
    for (const [key, value] of Object.entries(flags)) {
      await this.redis.set(`feature_flag:${key}`, value.toString());
    }

    return {
      message: 'Feature flags updated successfully',
      flags,
    };
  }

  async getFeatureFlags(): Promise<Record<string, boolean>> {
    const keys = await this.redis.getClient().keys('feature_flag:*');
    const flags: Record<string, boolean> = {};

    for (const key of keys) {
      const flagName = key.replace('feature_flag:', '');
      const value = await this.redis.get(key);
      flags[flagName] = value === 'true';
    }

    return flags;
  }

  async impersonateUser(adminId: string, userId: string) {
    // Check if admin has permission to impersonate
    const isAdmin = await this.isAdmin(adminId);
    if (!isAdmin) {
      throw new ForbiddenException('Insufficient permissions');
    }

    // Store impersonation session
    await this.redis.set(`impersonation:${adminId}`, userId, 60 * 60); // 1 hour

    return {
      message: 'Impersonation started',
      impersonatedUserId: userId,
    };
  }

  async stopImpersonation(adminId: string) {
    await this.redis.del(`impersonation:${adminId}`);

    return {
      message: 'Impersonation stopped',
    };
  }

  private async getUserGrowth() {
    const now = new Date();
    const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const lastMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [totalUsers, usersThisWeek, usersThisMonth] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({
        where: { createdAt: { gte: lastWeek } },
      }),
      this.prisma.user.count({
        where: { createdAt: { gte: lastMonth } },
      }),
    ]);

    return {
      totalUsers,
      usersThisWeek,
      usersThisMonth,
      growthRate: totalUsers > 0 ? (usersThisWeek / totalUsers) * 100 : 0,
    };
  }

  private async getFeedItemStats() {
    const [totalItems, pendingItems, realItems, fakeItems] = await Promise.all([
      this.prisma.feedItem.count(),
      this.prisma.feedItem.count({ where: { truth: 'PENDING' } }),
      this.prisma.feedItem.count({ where: { truth: 'REAL' } }),
      this.prisma.feedItem.count({ where: { truth: 'FAKE' } }),
    ]);

    return {
      totalItems,
      pendingItems,
      realItems,
      fakeItems,
      verificationRate: totalItems > 0 ? ((realItems + fakeItems) / totalItems) * 100 : 0,
    };
  }

  private async getBattleStats() {
    const [totalBattles, activeBattles, completedBattles] = await Promise.all([
      this.prisma.battle.count(),
      this.prisma.battle.count({ where: { status: 'active' } }),
      this.prisma.battle.count({ where: { status: 'settled' } }),
    ]);

    return {
      totalBattles,
      activeBattles,
      completedBattles,
      completionRate: totalBattles > 0 ? (completedBattles / totalBattles) * 100 : 0,
    };
  }

  private async getGuessStats() {
    const [totalGuesses, correctGuesses, averageLatency] = await Promise.all([
      this.prisma.guess.count(),
      this.prisma.guess.count({ where: { isCorrect: true } }),
      this.prisma.guess.aggregate({
        _avg: { latencyMs: true },
      }),
    ]);

    return {
      totalGuesses,
      correctGuesses,
      accuracy: totalGuesses > 0 ? (correctGuesses / totalGuesses) * 100 : 0,
      averageLatency: Math.round(averageLatency._avg.latencyMs || 0),
    };
  }

  private async isAdmin(userId: string): Promise<boolean> {
    // In a real implementation, you'd check user roles/permissions
    // For now, we'll use a simple check
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    // Simple admin check - in production, you'd have a proper role system
    return user?.handle === 'admin' || user?.email?.includes('admin');
  }
}
