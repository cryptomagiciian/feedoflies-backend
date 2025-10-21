import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsInt, Min, Max, IsNotEmpty } from 'class-validator';
import { z } from 'zod';
import { TruthType } from '@prisma/client';

// Zod schemas
export const MakeGuessSchema = z.object({
  feedItemId: z.string().min(1, 'Feed item ID is required'),
  answer: z.nativeEnum(TruthType),
  mode: z.enum(['solo', 'battle', 'drop', 'creator']).default('solo'),
  clientLatencyMs: z.number().min(0).max(10000),
  roundToken: z.string().min(1, 'Round token is required'),
});

// DTOs
export class MakeGuessDto {
  @ApiProperty({
    description: 'Feed item ID to guess on',
    example: 'clh1234567890',
  })
  @IsString()
  @IsNotEmpty()
  feedItemId: string;

  @ApiProperty({
    description: 'User answer',
    enum: TruthType,
    example: 'REAL',
  })
  @IsEnum(TruthType)
  answer: TruthType;

  @ApiProperty({
    description: 'Game mode',
    enum: ['solo', 'battle', 'drop', 'creator'],
    example: 'solo',
  })
  @IsEnum(['solo', 'battle', 'drop', 'creator'])
  mode: 'solo' | 'battle' | 'drop' | 'creator';

  @ApiProperty({
    description: 'Client-side latency in milliseconds',
    example: 620,
  })
  @IsInt()
  @Min(0)
  @Max(10000)
  clientLatencyMs: number;

  @ApiProperty({
    description: 'Round token for this guess session',
    example: 'eyJpZCI6ImNsMTIzNDU2Nzg5MCJ9',
  })
  @IsString()
  @IsNotEmpty()
  roundToken: string;
}

export class GuessResponseDto {
  @ApiProperty({
    description: 'Whether the guess was correct',
    example: true,
  })
  isCorrect: boolean;

  @ApiProperty({
    description: 'Explanation of the correct answer',
    example: 'This news article is from a verified source and has been fact-checked.',
  })
  explanation: string;

  @ApiProperty({
    description: 'Current streak after this guess',
    example: 7,
  })
  streak: number;

  @ApiProperty({
    description: 'XP gained from this guess',
    example: 35,
  })
  xpGained: number;

  @ApiProperty({
    description: 'Multiplier applied to base score',
    example: 1.6,
  })
  multiplier: number;

  @ApiProperty({
    description: 'Whether user is eligible for loot box roll',
    example: true,
  })
  lootRollEligible: boolean;

  @ApiProperty({
    description: 'Base points before multipliers',
    example: 20,
  })
  basePoints: number;

  @ApiProperty({
    description: 'Speed multiplier (0.5-1.5)',
    example: 1.2,
  })
  speedMultiplier: number;

  @ApiProperty({
    description: 'Streak multiplier (1.0-2.5)',
    example: 1.4,
  })
  streakMultiplier: number;

  @ApiProperty({
    description: 'Total score breakdown',
    example: {
      base: 20,
      speed: 1.2,
      streak: 1.4,
      total: 33.6,
    },
  })
  scoreBreakdown: {
    base: number;
    speed: number;
    streak: number;
    total: number;
  };
}

export class GuessTokenDto {
  @ApiProperty({
    description: 'Round token for this guess session',
    example: 'eyJpZCI6ImNsMTIzNDU2Nzg5MCJ9',
  })
  token: string;

  @ApiProperty({
    description: 'Token expiration timestamp',
    example: 1701388800000,
  })
  expiresAt: number;

  @ApiProperty({
    description: 'Feed item ID this token is for',
    example: 'clh1234567890',
  })
  feedItemId: string;
}
