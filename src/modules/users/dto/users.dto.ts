import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsUrl, MinLength, MaxLength, IsInt, Min, Max } from 'class-validator';
import { z } from 'zod';

// Zod schemas
export const UpdateProfileSchema = z.object({
  handle: z.string().min(3).max(20).optional(),
  avatarUrl: z.string().url().optional(),
});

export const UpdateStatsSchema = z.object({
  region: z.string().optional(),
});

// DTOs
export class UpdateProfileDto {
  @ApiProperty({
    description: 'User handle',
    example: 'crypto_trader_123',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(20)
  handle?: string;

  @ApiProperty({
    description: 'Avatar URL',
    example: 'https://example.com/avatar.jpg',
    required: false,
  })
  @IsUrl()
  @IsOptional()
  avatarUrl?: string;
}

export class UpdateStatsDto {
  @ApiProperty({
    description: 'User region',
    example: 'US',
    required: false,
  })
  @IsString()
  @IsOptional()
  region?: string;
}

export class UserProfileDto {
  @ApiProperty({
    description: 'User ID',
    example: 'clh1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'User handle',
    example: 'crypto_trader_123',
  })
  handle: string;

  @ApiProperty({
    description: 'User email',
    example: 'user@example.com',
    required: false,
  })
  email?: string;

  @ApiProperty({
    description: 'Wallet address',
    example: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
    required: false,
  })
  wallet?: string;

  @ApiProperty({
    description: 'Avatar URL',
    example: 'https://example.com/avatar.jpg',
    required: false,
  })
  avatarUrl?: string;

  @ApiProperty({
    description: 'Account creation date',
    example: '2023-12-01T00:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update date',
    example: '2023-12-01T00:00:00.000Z',
  })
  updatedAt: Date;
}

export class UserStatsDto {
  @ApiProperty({
    description: 'User ID',
    example: 'clh1234567890',
  })
  userId: string;

  @ApiProperty({
    description: 'Total guesses made',
    example: 150,
  })
  totalGuesses: number;

  @ApiProperty({
    description: 'Correct guesses',
    example: 120,
  })
  correctGuesses: number;

  @ApiProperty({
    description: 'Best streak achieved',
    example: 15,
  })
  bestStreak: number;

  @ApiProperty({
    description: 'Current streak',
    example: 7,
  })
  currentStreak: number;

  @ApiProperty({
    description: 'Total XP earned',
    example: 2500,
  })
  xp: number;

  @ApiProperty({
    description: 'ELO rating for battles',
    example: 1250,
  })
  elo: number;

  @ApiProperty({
    description: 'User region',
    example: 'US',
    required: false,
  })
  region?: string;

  @ApiProperty({
    description: 'Last played date',
    example: '2023-12-01T00:00:00.000Z',
    required: false,
  })
  lastPlayedAt?: Date;
}

export class UserInventoryDto {
  @ApiProperty({
    description: 'User ID',
    example: 'clh1234567890',
  })
  userId: string;

  @ApiProperty({
    description: 'Number of unopened loot boxes',
    example: 5,
  })
  lootBoxes: number;

  @ApiProperty({
    description: 'Token balance',
    example: 1000,
  })
  tokens: number;
}

export class LeaderboardEntryDto {
  @ApiProperty({
    description: 'User ID',
    example: 'clh1234567890',
  })
  userId: string;

  @ApiProperty({
    description: 'User handle',
    example: 'crypto_trader_123',
  })
  handle: string;

  @ApiProperty({
    description: 'Avatar URL',
    example: 'https://example.com/avatar.jpg',
    required: false,
  })
  avatarUrl?: string;

  @ApiProperty({
    description: 'Score value (XP, streak, or ELO)',
    example: 2500,
  })
  score: number;

  @ApiProperty({
    description: 'Rank position',
    example: 1,
  })
  rank: number;
}

export class LeaderboardDto {
  @ApiProperty({
    description: 'Leaderboard type',
    example: 'xp',
  })
  type: 'xp' | 'streak' | 'elo';

  @ApiProperty({
    description: 'Leaderboard entries',
    type: [LeaderboardEntryDto],
  })
  entries: LeaderboardEntryDto[];

  @ApiProperty({
    description: 'Total number of users',
    example: 1000,
  })
  totalUsers: number;
}
