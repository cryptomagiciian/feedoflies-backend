import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, Max, IsEnum, IsNotEmpty } from 'class-validator';
import { z } from 'zod';
import { TruthType } from '@prisma/client';

// Zod schemas
export const CreateBattleSchema = z.object({
  opponentId: z.string().min(1, 'Opponent ID is required'),
  stake: z.number().min(0).max(10000).default(0),
  rounds: z.number().min(1).max(10).default(5),
});

export const JoinBattleSchema = z.object({
  stake: z.number().min(0).max(10000).default(0),
});

export const BattleGuessSchema = z.object({
  feedItemId: z.string().min(1, 'Feed item ID is required'),
  answer: z.nativeEnum(TruthType),
  latencyMs: z.number().min(0).max(10000),
  roundToken: z.string().min(1, 'Round token is required'),
});

// DTOs
export class CreateBattleDto {
  @ApiProperty({
    description: 'Opponent user ID',
    example: 'clh1234567890',
  })
  @IsString()
  @IsNotEmpty()
  opponentId: string;

  @ApiProperty({
    description: 'Token stake amount (0 for XP-only battles)',
    example: 100,
    default: 0,
  })
  @IsInt()
  @Min(0)
  @Max(10000)
  @IsOptional()
  stake?: number;

  @ApiProperty({
    description: 'Number of rounds in the battle',
    example: 5,
    default: 5,
  })
  @IsInt()
  @Min(1)
  @Max(10)
  @IsOptional()
  rounds?: number;
}

export class JoinBattleDto {
  @ApiProperty({
    description: 'Token stake amount (must match battle stake)',
    example: 100,
    default: 0,
  })
  @IsInt()
  @Min(0)
  @Max(10000)
  @IsOptional()
  stake?: number;
}

export class BattleGuessDto {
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
    description: 'Client-side latency in milliseconds',
    example: 620,
  })
  @IsInt()
  @Min(0)
  @Max(10000)
  latencyMs: number;

  @ApiProperty({
    description: 'Round token for this guess session',
    example: 'eyJpZCI6ImNsMTIzNDU2Nzg5MCJ9',
  })
  @IsString()
  @IsNotEmpty()
  roundToken: string;
}

export class BattleDto {
  @ApiProperty({
    description: 'Battle ID',
    example: 'clh1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Player A ID',
    example: 'clh1234567890',
  })
  aId: string;

  @ApiProperty({
    description: 'Player B ID',
    example: 'clh9876543210',
  })
  bId: string;

  @ApiProperty({
    description: 'Token stake amount',
    example: 100,
  })
  stake: number;

  @ApiProperty({
    description: 'Battle status',
    enum: ['pending', 'active', 'settled', 'canceled'],
    example: 'active',
  })
  status: string;

  @ApiProperty({
    description: 'Battle creation date',
    example: '2023-12-01T00:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Battle start date',
    example: '2023-12-01T00:00:00.000Z',
    required: false,
  })
  startedAt?: Date;

  @ApiProperty({
    description: 'Battle end date',
    example: '2023-12-01T00:00:00.000Z',
    required: false,
  })
  endedAt?: Date;

  @ApiProperty({
    description: 'Player A score',
    example: 150,
  })
  aScore: number;

  @ApiProperty({
    description: 'Player B score',
    example: 120,
  })
  bScore: number;

  @ApiProperty({
    description: 'Winner ID',
    example: 'clh1234567890',
    required: false,
  })
  winnerId?: string;

  @ApiProperty({
    description: 'Player A details',
  })
  playerA: {
    id: string;
    handle: string;
    avatarUrl?: string;
  };

  @ApiProperty({
    description: 'Player B details',
  })
  playerB: {
    id: string;
    handle: string;
    avatarUrl?: string;
  };
}

export class BattleStateDto {
  @ApiProperty({
    description: 'Battle ID',
    example: 'clh1234567890',
  })
  battleId: string;

  @ApiProperty({
    description: 'Current status',
    enum: ['pending', 'active', 'settled', 'canceled'],
    example: 'active',
  })
  status: string;

  @ApiProperty({
    description: 'Current round number',
    example: 3,
  })
  currentRound: number;

  @ApiProperty({
    description: 'Total rounds',
    example: 5,
  })
  totalRounds: number;

  @ApiProperty({
    description: 'Seconds left in current round',
    example: 45,
  })
  secondsLeft: number;

  @ApiProperty({
    description: 'Player A score',
    example: 150,
  })
  aScore: number;

  @ApiProperty({
    description: 'Player B score',
    example: 120,
  })
  bScore: number;

  @ApiProperty({
    description: 'Current feed item',
    required: false,
  })
  currentItem?: {
    id: string;
    type: string;
    title?: string;
    text?: string;
    mediaUrl?: string;
  };

  @ApiProperty({
    description: 'Round results',
    type: [Object],
  })
  roundResults: Array<{
    round: number;
    aGuess?: { answer: string; isCorrect: boolean; latencyMs: number };
    bGuess?: { answer: string; isCorrect: boolean; latencyMs: number };
  }>;
}

export class BattleResultDto {
  @ApiProperty({
    description: 'Battle ID',
    example: 'clh1234567890',
  })
  battleId: string;

  @ApiProperty({
    description: 'Winner ID',
    example: 'clh1234567890',
  })
  winnerId: string;

  @ApiProperty({
    description: 'Final scores',
    example: { aScore: 150, bScore: 120 },
  })
  finalScores: {
    aScore: number;
    bScore: number;
  };

  @ApiProperty({
    description: 'XP gained by winner',
    example: 50,
  })
  winnerXpGained: number;

  @ApiProperty({
    description: 'XP gained by loser',
    example: 20,
  })
  loserXpGained: number;

  @ApiProperty({
    description: 'Token winnings (if any)',
    example: 200,
    required: false,
  })
  tokenWinnings?: number;

  @ApiProperty({
    description: 'ELO changes',
    example: { aEloChange: 15, bEloChange: -15 },
  })
  eloChanges: {
    aEloChange: number;
    bEloChange: number;
  };
}
