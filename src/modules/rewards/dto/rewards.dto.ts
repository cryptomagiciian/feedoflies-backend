import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsInt, Min, Max, IsNotEmpty } from 'class-validator';
import { z } from 'zod';

// Zod schemas
export const OpenLootBoxSchema = z.object({
  lootBoxId: z.string().min(1, 'Loot box ID is required'),
});

export const ClaimRewardSchema = z.object({
  rewardType: z.enum(['xp', 'tokens', 'loot_box']),
  amount: z.number().min(1).optional(),
  rewardId: z.string().min(1).optional(),
});

// DTOs
export class OpenLootBoxDto {
  @ApiProperty({
    description: 'Loot box ID to open',
    example: 'clh1234567890',
  })
  @IsString()
  @IsNotEmpty()
  lootBoxId: string;
}

export class ClaimRewardDto {
  @ApiProperty({
    description: 'Type of reward to claim',
    enum: ['xp', 'tokens', 'loot_box'],
    example: 'xp',
  })
  @IsEnum(['xp', 'tokens', 'loot_box'])
  rewardType: 'xp' | 'tokens' | 'loot_box';

  @ApiProperty({
    description: 'Amount of reward (for xp/tokens)',
    example: 100,
    required: false,
  })
  @IsInt()
  @Min(1)
  @IsOptional()
  amount?: number;

  @ApiProperty({
    description: 'Reward ID (for specific rewards)',
    example: 'clh1234567890',
    required: false,
  })
  @IsString()
  @IsOptional()
  rewardId?: string;
}

export class LootBoxDto {
  @ApiProperty({
    description: 'Loot box ID',
    example: 'clh1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Loot box name',
    example: 'Common Loot Box',
  })
  name: string;

  @ApiProperty({
    description: 'Loot box description',
    example: 'Contains common rewards',
  })
  description: string;

  @ApiProperty({
    description: 'Loot box rarity',
    enum: ['common', 'rare', 'epic', 'legendary'],
    example: 'common',
  })
  rarity: string;

  @ApiProperty({
    description: 'XP reward amount',
    example: 50,
  })
  xpReward: number;

  @ApiProperty({
    description: 'Token reward amount',
    example: 25,
  })
  tokenReward: number;

  @ApiProperty({
    description: 'Drop probability (0.0 to 1.0)',
    example: 0.7,
  })
  probability: number;
}

export class LootBoxResultDto {
  @ApiProperty({
    description: 'Loot box ID',
    example: 'clh1234567890',
  })
  lootBoxId: string;

  @ApiProperty({
    description: 'Rewards received',
    example: { xp: 50, tokens: 25 },
  })
  rewards: {
    xp: number;
    tokens: number;
  };

  @ApiProperty({
    description: 'Rarity of the loot box',
    example: 'common',
  })
  rarity: string;

  @ApiProperty({
    description: 'Whether this was a rare drop',
    example: false,
  })
  isRare: boolean;
}

export class RewardHistoryDto {
  @ApiProperty({
    description: 'Reward ID',
    example: 'clh1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Reward type',
    enum: ['xp', 'tokens', 'loot_box'],
    example: 'xp',
  })
  type: string;

  @ApiProperty({
    description: 'Reward amount',
    example: 100,
  })
  amount: number;

  @ApiProperty({
    description: 'Source of the reward',
    example: 'daily_checkin',
  })
  source: string;

  @ApiProperty({
    description: 'Reward date',
    example: '2023-12-01T00:00:00.000Z',
  })
  createdAt: Date;
}

export class AchievementDto {
  @ApiProperty({
    description: 'Achievement ID',
    example: 'clh1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Achievement name',
    example: 'First Victory',
  })
  name: string;

  @ApiProperty({
    description: 'Achievement description',
    example: 'Win your first battle',
  })
  description: string;

  @ApiProperty({
    description: 'Achievement icon',
    example: '🏆',
  })
  icon: string;

  @ApiProperty({
    description: 'XP reward for completing',
    example: 100,
  })
  xpReward: number;

  @ApiProperty({
    description: 'Token reward for completing',
    example: 50,
  })
  tokenReward: number;

  @ApiProperty({
    description: 'Whether achievement is completed',
    example: true,
  })
  isCompleted: boolean;

  @ApiProperty({
    description: 'Whether reward has been claimed',
    example: false,
  })
  isClaimed: boolean;

  @ApiProperty({
    description: 'Completion date',
    example: '2023-12-01T00:00:00.000Z',
    required: false,
  })
  completedAt?: Date;
}

export class DailyCheckInDto {
  @ApiProperty({
    description: 'Check-in day number',
    example: 5,
  })
  day: number;

  @ApiProperty({
    description: 'XP reward for today',
    example: 25,
  })
  xpReward: number;

  @ApiProperty({
    description: 'Token reward for today',
    example: 10,
  })
  tokenReward: number;

  @ApiProperty({
    description: 'Bonus reward (if any)',
    example: 'loot_box',
    required: false,
  })
  bonusReward?: string;

  @ApiProperty({
    description: 'Next check-in date',
    example: '2023-12-02T00:00:00.000Z',
  })
  nextCheckIn: Date;
}
