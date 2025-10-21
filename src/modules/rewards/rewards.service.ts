import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { StatsService } from '../users/stats.service';
import { InventoryService } from '../users/inventory.service';
import { ClaimRewardDto, RewardHistoryDto, AchievementDto, DailyCheckInDto } from './dto/rewards.dto';

@Injectable()
export class RewardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly statsService: StatsService,
    private readonly inventoryService: InventoryService,
  ) {}

  async claimReward(userId: string, claimRewardDto: ClaimRewardDto): Promise<{ message: string; reward: any }> {
    const { rewardType, amount, rewardId } = claimRewardDto;

    switch (rewardType) {
      case 'xp':
        if (!amount) {
          throw new BadRequestException('Amount is required for XP rewards');
        }
        await this.statsService.updateGuessStats(userId, true, amount);
        return { message: `Claimed ${amount} XP`, reward: { type: 'xp', amount } };

      case 'tokens':
        if (!amount) {
          throw new BadRequestException('Amount is required for token rewards');
        }
        await this.inventoryService.addTokens(userId, amount);
        return { message: `Claimed ${amount} tokens`, reward: { type: 'tokens', amount } };

      case 'loot_box':
        if (!rewardId) {
          throw new BadRequestException('Reward ID is required for loot box rewards');
        }
        await this.inventoryService.addLootBoxes(userId, 1);
        return { message: 'Claimed 1 loot box', reward: { type: 'loot_box', amount: 1 } };

      default:
        throw new BadRequestException('Invalid reward type');
    }
  }

  async getRewardHistory(userId: string, limit: number = 50): Promise<RewardHistoryDto[]> {
    // In a real implementation, you'd have a rewards table
    // For now, we'll return a mock history based on user activity
    const [guesses, battles] = await Promise.all([
      this.prisma.guess.findMany({
        where: { userId },
        take: limit / 2,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          xpGained: true,
          createdAt: true,
          mode: true,
        },
      }),
      this.prisma.battle.findMany({
        where: {
          OR: [{ aId: userId }, { bId: userId }],
          status: 'settled',
        },
        take: limit / 2,
        orderBy: { endedAt: 'desc' },
        select: {
          id: true,
          aScore: true,
          bScore: true,
          endedAt: true,
          aId: true,
        },
      }),
    ]);

    const history: RewardHistoryDto[] = [];

    // Add guess rewards
    guesses.forEach(guess => {
      if (guess.xpGained > 0) {
        history.push({
          id: `guess_${guess.id}`,
          type: 'xp',
          amount: guess.xpGained,
          source: `guess_${guess.mode}`,
          createdAt: guess.createdAt,
        });
      }
    });

    // Add battle rewards
    battles.forEach(battle => {
      const isWinner = (battle.aId === userId && battle.aScore > battle.bScore) ||
                      (battle.aId !== userId && battle.bScore > battle.aScore);
      const score = battle.aId === userId ? battle.aScore : battle.bScore;
      
      if (score > 0) {
        history.push({
          id: `battle_${battle.id}`,
          type: 'xp',
          amount: Math.round(score * 0.1),
          source: isWinner ? 'battle_win' : 'battle_participation',
          createdAt: battle.endedAt!,
        });
      }
    });

    return history.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }

  async getRewardsLeaderboard(limit: number = 100): Promise<Array<{ userId: string; handle: string; totalXp: number; rank: number }>> {
    const stats = await this.prisma.userStats.findMany({
      orderBy: { xp: 'desc' },
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            handle: true,
          },
        },
      },
    });

    return stats.map((stat, index) => ({
      userId: stat.userId,
      handle: stat.user.handle,
      totalXp: stat.xp,
      rank: index + 1,
    }));
  }

  async dailyCheckIn(userId: string): Promise<DailyCheckInDto> {
    const today = new Date().toISOString().split('T')[0];
    const checkInKey = `daily_checkin:${userId}:${today}`;
    
    const hasCheckedIn = await this.redis.exists(checkInKey);
    if (hasCheckedIn) {
      throw new BadRequestException('Already checked in today');
    }

    // Get current streak
    const streakKey = `daily_streak:${userId}`;
    const currentStreak = parseInt(await this.redis.get(streakKey) || '0');
    const newStreak = currentStreak + 1;

    // Calculate rewards based on streak
    const baseXp = 25;
    const baseTokens = 10;
    const streakBonus = Math.min(newStreak * 5, 50); // Max 50 bonus
    
    const xpReward = baseXp + streakBonus;
    const tokenReward = baseTokens + Math.floor(streakBonus / 2);

    // Check for bonus rewards
    let bonusReward: string | undefined;
    if (newStreak % 7 === 0) {
      bonusReward = 'loot_box';
      await this.inventoryService.addLootBoxes(userId, 1);
    }

    // Award rewards
    await this.statsService.updateGuessStats(userId, true, xpReward);
    await this.inventoryService.addTokens(userId, tokenReward);

    // Update streak
    await this.redis.set(streakKey, newStreak.toString(), 2 * 24 * 60 * 60); // 2 days
    await this.redis.set(checkInKey, '1', 24 * 60 * 60); // 24 hours

    const nextCheckIn = new Date();
    nextCheckIn.setDate(nextCheckIn.getDate() + 1);
    nextCheckIn.setHours(0, 0, 0, 0);

    return {
      day: newStreak,
      xpReward,
      tokenReward,
      bonusReward,
      nextCheckIn,
    };
  }

  async getUserAchievements(userId: string): Promise<AchievementDto[]> {
    const stats = await this.statsService.getStats(userId);
    const inventory = await this.inventoryService.getInventory(userId);

    const achievements: AchievementDto[] = [
      {
        id: 'first_guess',
        name: 'First Guess',
        description: 'Make your first guess',
        icon: '🎯',
        xpReward: 10,
        tokenReward: 5,
        isCompleted: stats.totalGuesses > 0,
        isClaimed: false,
        completedAt: stats.totalGuesses > 0 ? new Date() : undefined,
      },
      {
        id: 'first_correct',
        name: 'First Correct',
        description: 'Get your first correct guess',
        icon: '✅',
        xpReward: 25,
        tokenReward: 10,
        isCompleted: stats.correctGuesses > 0,
        isClaimed: false,
        completedAt: stats.correctGuesses > 0 ? new Date() : undefined,
      },
      {
        id: 'streak_5',
        name: 'Hot Streak',
        description: 'Get a 5-guess streak',
        icon: '🔥',
        xpReward: 50,
        tokenReward: 25,
        isCompleted: stats.bestStreak >= 5,
        isClaimed: false,
        completedAt: stats.bestStreak >= 5 ? new Date() : undefined,
      },
      {
        id: 'streak_10',
        name: 'On Fire',
        description: 'Get a 10-guess streak',
        icon: '🚀',
        xpReward: 100,
        tokenReward: 50,
        isCompleted: stats.bestStreak >= 10,
        isClaimed: false,
        completedAt: stats.bestStreak >= 10 ? new Date() : undefined,
      },
      {
        id: 'xp_1000',
        name: 'XP Collector',
        description: 'Earn 1000 XP',
        icon: '⭐',
        xpReward: 100,
        tokenReward: 50,
        isCompleted: stats.xp >= 1000,
        isClaimed: false,
        completedAt: stats.xp >= 1000 ? new Date() : undefined,
      },
      {
        id: 'guesses_100',
        name: 'Century',
        description: 'Make 100 guesses',
        icon: '💯',
        xpReward: 200,
        tokenReward: 100,
        isCompleted: stats.totalGuesses >= 100,
        isClaimed: false,
        completedAt: stats.totalGuesses >= 100 ? new Date() : undefined,
      },
    ];

    return achievements;
  }

  async claimAchievement(userId: string, achievementId: string): Promise<{ message: string; reward: any }> {
    const achievements = await this.getUserAchievements(userId);
    const achievement = achievements.find(a => a.id === achievementId);

    if (!achievement) {
      throw new NotFoundException('Achievement not found');
    }

    if (!achievement.isCompleted) {
      throw new BadRequestException('Achievement not completed');
    }

    if (achievement.isClaimed) {
      throw new BadRequestException('Achievement already claimed');
    }

    // Award rewards
    if (achievement.xpReward > 0) {
      await this.statsService.updateGuessStats(userId, true, achievement.xpReward);
    }

    if (achievement.tokenReward > 0) {
      await this.inventoryService.addTokens(userId, achievement.tokenReward);
    }

    // Mark as claimed (in a real implementation, you'd store this in the database)
    achievement.isClaimed = true;

    return {
      message: `Achievement "${achievement.name}" claimed!`,
      reward: {
        xp: achievement.xpReward,
        tokens: achievement.tokenReward,
      },
    };
  }

  async getDailyStreak(userId: string): Promise<number> {
    const streakKey = `daily_streak:${userId}`;
    const streak = await this.redis.get(streakKey);
    return streak ? parseInt(streak) : 0;
  }

  async resetDailyStreaks(): Promise<void> {
    // This would be called by a cron job to reset streaks for users who missed a day
    const keys = await this.redis.getClient().keys('daily_streak:*');
    
    for (const key of keys) {
      const ttl = await this.redis.ttl(key);
      if (ttl <= 0) {
        await this.redis.del(key);
      }
    }
  }
}
