import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { InventoryService } from '../users/inventory.service';
import { StatsService } from '../users/stats.service';
import { OpenLootBoxDto, LootBoxDto, LootBoxResultDto } from './dto/rewards.dto';

@Injectable()
export class LootBoxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly statsService: StatsService,
  ) {}

  async getAvailableLootBoxes(): Promise<LootBoxDto[]> {
    return this.prisma.lootBox.findMany({
      orderBy: { rarity: 'asc' },
    });
  }

  async getUserLootBoxes(userId: string): Promise<Array<{ lootBox: LootBoxDto; count: number }>> {
    const userLootBoxes = await this.prisma.userLootBox.findMany({
      where: { userId, openedAt: null },
      include: { lootBox: true },
    });

    const lootBoxCounts = new Map<string, { lootBox: LootBoxDto; count: number }>();

    userLootBoxes.forEach(userLootBox => {
      const key = userLootBox.lootBoxId;
      if (lootBoxCounts.has(key)) {
        lootBoxCounts.get(key)!.count++;
      } else {
        lootBoxCounts.set(key, {
          lootBox: userLootBox.lootBox,
          count: 1,
        });
      }
    });

    return Array.from(lootBoxCounts.values());
  }

  async openLootBox(userId: string, openLootBoxDto: OpenLootBoxDto): Promise<LootBoxResultDto> {
    const { lootBoxId } = openLootBoxDto;

    // Check if user has this loot box
    const userLootBox = await this.prisma.userLootBox.findFirst({
      where: {
        userId,
        lootBoxId,
        openedAt: null,
      },
      include: { lootBox: true },
    });

    if (!userLootBox) {
      throw new NotFoundException('Loot box not found or already opened');
    }

    const lootBox = userLootBox.lootBox;

    // Calculate rewards based on rarity and probability
    const rewards = this.calculateLootBoxRewards(lootBox);
    const isRare = this.isRareDrop(lootBox);

    // Award rewards
    if (rewards.xp > 0) {
      await this.statsService.updateGuessStats(userId, true, rewards.xp);
    }

    if (rewards.tokens > 0) {
      await this.inventoryService.addTokens(userId, rewards.tokens);
    }

    // Mark loot box as opened
    await this.prisma.userLootBox.update({
      where: { id: userLootBox.id },
      data: { openedAt: new Date() },
    });

    return {
      lootBoxId,
      rewards,
      rarity: lootBox.rarity,
      isRare,
    };
  }

  async awardLootBox(userId: string, lootBoxId: string): Promise<void> {
    const lootBox = await this.prisma.lootBox.findUnique({
      where: { id: lootBoxId },
    });

    if (!lootBox) {
      throw new NotFoundException('Loot box not found');
    }

    await this.prisma.userLootBox.create({
      data: {
        userId,
        lootBoxId,
      },
    });

    // Update inventory count
    await this.inventoryService.addLootBoxes(userId, 1);
  }

  async createLootBox(lootBoxData: {
    name: string;
    description: string;
    rarity: string;
    xpReward: number;
    tokenReward: number;
    probability: number;
  }): Promise<LootBoxDto> {
    return this.prisma.lootBox.create({
      data: lootBoxData,
    });
  }

  async getLootBoxStats(): Promise<{
    totalLootBoxes: number;
    openedLootBoxes: number;
    averageRewards: { xp: number; tokens: number };
    rarityDistribution: Record<string, number>;
  }> {
    const [
      totalLootBoxes,
      openedLootBoxes,
      rarityDistribution,
    ] = await Promise.all([
      this.prisma.lootBox.count(),
      this.prisma.userLootBox.count({ where: { openedAt: { not: null } } }),
      this.getRarityDistribution(),
    ]);

    // Calculate average rewards (simplified)
    const averageRewards = {
      xp: 50, // This would be calculated from actual opened loot boxes
      tokens: 25,
    };

    return {
      totalLootBoxes,
      openedLootBoxes,
      averageRewards,
      rarityDistribution,
    };
  }

  private calculateLootBoxRewards(lootBox: any): { xp: number; tokens: number } {
    const baseXp = lootBox.xpReward;
    const baseTokens = lootBox.tokenReward;

    // Add some randomness (±20%)
    const xpVariation = Math.random() * 0.4 - 0.2; // -20% to +20%
    const tokenVariation = Math.random() * 0.4 - 0.2;

    const xp = Math.round(baseXp * (1 + xpVariation));
    const tokens = Math.round(baseTokens * (1 + tokenVariation));

    return {
      xp: Math.max(1, xp),
      tokens: Math.max(0, tokens),
    };
  }

  private isRareDrop(lootBox: any): boolean {
    // Higher rarity loot boxes have lower drop rates
    const rarityMultipliers = {
      common: 1.0,
      rare: 0.3,
      epic: 0.1,
      legendary: 0.01,
    };

    const multiplier = rarityMultipliers[lootBox.rarity] || 1.0;
    return Math.random() < (multiplier * 0.1); // 10% chance of rare drop
  }

  private async getRarityDistribution(): Promise<Record<string, number>> {
    const distribution = await this.prisma.lootBox.groupBy({
      by: ['rarity'],
      _count: { rarity: true },
    });

    return distribution.reduce((acc, item) => {
      acc[item.rarity] = item._count.rarity;
      return acc;
    }, {} as Record<string, number>);
  }

  async seedLootBoxes(): Promise<void> {
    const existingLootBoxes = await this.prisma.lootBox.count();
    if (existingLootBoxes > 0) {
      return; // Already seeded
    }

    const lootBoxes = [
      {
        name: 'Common Loot Box',
        description: 'Contains common rewards',
        rarity: 'common',
        xpReward: 25,
        tokenReward: 10,
        probability: 0.7,
      },
      {
        name: 'Rare Loot Box',
        description: 'Contains rare rewards',
        rarity: 'rare',
        xpReward: 75,
        tokenReward: 35,
        probability: 0.2,
      },
      {
        name: 'Epic Loot Box',
        description: 'Contains epic rewards',
        rarity: 'epic',
        xpReward: 150,
        tokenReward: 75,
        probability: 0.08,
      },
      {
        name: 'Legendary Loot Box',
        description: 'Contains legendary rewards',
        rarity: 'legendary',
        xpReward: 500,
        tokenReward: 250,
        probability: 0.02,
      },
    ];

    await this.prisma.lootBox.createMany({
      data: lootBoxes,
    });
  }
}
