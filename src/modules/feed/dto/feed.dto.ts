import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsArray, IsInt, Min, Max, IsUrl, IsNotEmpty } from 'class-validator';
import { z } from 'zod';
import { FeedType, TruthType } from '@prisma/client';

// Zod schemas
export const GetFeedSchema = z.object({
  cursor: z.string().optional(),
  mode: z.enum(['solo', 'battle', 'drop', 'creator']).optional(),
  categories: z.string().optional(),
  difficulty: z.number().min(1).max(5).optional(),
});

export const SubmitFakeSchema = z.object({
  type: z.nativeEnum(FeedType),
  title: z.string().min(1).max(200),
  text: z.string().min(1).max(1000).optional(),
  sourceUrl: z.string().url().optional(),
  author: z.string().min(1).max(100).optional(),
  mediaUrl: z.string().url().optional(),
  categories: z.array(z.string()).min(1),
  difficulty: z.number().min(1).max(5).default(1),
});

export const VerifyItemSchema = z.object({
  truth: z.nativeEnum(TruthType),
  sourceNotes: z.string().min(1).max(500).optional(),
  factLinks: z.array(z.string().url()).optional(),
});

// DTOs
export class GetFeedDto {
  @ApiProperty({
    description: 'Pagination cursor',
    example: 'eyJpZCI6ImNsMTIzNDU2Nzg5MCJ9',
    required: false,
  })
  @IsString()
  @IsOptional()
  cursor?: string;

  @ApiProperty({
    description: 'Game mode',
    enum: ['solo', 'battle', 'drop', 'creator'],
    example: 'solo',
    required: false,
  })
  @IsEnum(['solo', 'battle', 'drop', 'creator'])
  @IsOptional()
  mode?: 'solo' | 'battle' | 'drop' | 'creator';

  @ApiProperty({
    description: 'Comma-separated categories',
    example: 'crypto,politics',
    required: false,
  })
  @IsString()
  @IsOptional()
  categories?: string;

  @ApiProperty({
    description: 'Difficulty level (1-5)',
    example: 3,
    required: false,
  })
  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  difficulty?: number;
}

export class SubmitFakeDto {
  @ApiProperty({
    description: 'Feed item type',
    enum: FeedType,
    example: 'NEWS',
  })
  @IsEnum(FeedType)
  type: FeedType;

  @ApiProperty({
    description: 'Item title',
    example: 'Breaking: Major Crypto Exchange Hacked',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'Item text content',
    example: 'A major cryptocurrency exchange has been compromised...',
    maxLength: 1000,
    required: false,
  })
  @IsString()
  @IsOptional()
  text?: string;

  @ApiProperty({
    description: 'Source URL',
    example: 'https://example.com/news',
    required: false,
  })
  @IsUrl()
  @IsOptional()
  sourceUrl?: string;

  @ApiProperty({
    description: 'Author name',
    example: 'John Doe',
    maxLength: 100,
    required: false,
  })
  @IsString()
  @IsOptional()
  author?: string;

  @ApiProperty({
    description: 'Media URL (image/video)',
    example: 'https://example.com/image.jpg',
    required: false,
  })
  @IsUrl()
  @IsOptional()
  mediaUrl?: string;

  @ApiProperty({
    description: 'Categories',
    example: ['crypto', 'security'],
  })
  @IsArray()
  @IsString({ each: true })
  categories: string[];

  @ApiProperty({
    description: 'Difficulty level (1-5)',
    example: 3,
  })
  @IsInt()
  @Min(1)
  @Max(5)
  difficulty: number;
}

export class VerifyItemDto {
  @ApiProperty({
    description: 'Truth classification',
    enum: TruthType,
    example: 'FAKE',
  })
  @IsEnum(TruthType)
  truth: TruthType;

  @ApiProperty({
    description: 'Source notes for verification',
    example: 'This is a fabricated story with no real sources',
    maxLength: 500,
    required: false,
  })
  @IsString()
  @IsOptional()
  sourceNotes?: string;

  @ApiProperty({
    description: 'Fact-checking links',
    example: ['https://factcheck.org/example'],
    required: false,
  })
  @IsArray()
  @IsUrl({}, { each: true })
  @IsOptional()
  factLinks?: string[];
}

export class FeedItemDto {
  @ApiProperty({
    description: 'Feed item ID',
    example: 'clh1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Feed item type',
    enum: FeedType,
    example: 'NEWS',
  })
  type: FeedType;

  @ApiProperty({
    description: 'Item title',
    example: 'Breaking: Major Crypto Exchange Hacked',
  })
  title?: string;

  @ApiProperty({
    description: 'Item text content',
    example: 'A major cryptocurrency exchange has been compromised...',
  })
  text?: string;

  @ApiProperty({
    description: 'Source URL',
    example: 'https://example.com/news',
  })
  sourceUrl?: string;

  @ApiProperty({
    description: 'Author name',
    example: 'John Doe',
  })
  author?: string;

  @ApiProperty({
    description: 'Media URL',
    example: 'https://example.com/image.jpg',
  })
  mediaUrl?: string;

  @ApiProperty({
    description: 'Truth classification',
    enum: TruthType,
    example: 'PENDING',
  })
  truth: TruthType;

  @ApiProperty({
    description: 'Difficulty level (1-5)',
    example: 3,
  })
  difficulty: number;

  @ApiProperty({
    description: 'Categories',
    example: ['crypto', 'security'],
  })
  categories: string[];

  @ApiProperty({
    description: 'Creation date',
    example: '2023-12-01T00:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Total guesses made',
    example: 150,
  })
  totalGuesses: number;

  @ApiProperty({
    description: 'Correct guess rate',
    example: 0.65,
  })
  correctRate: number;
}

export class FeedResponseDto {
  @ApiProperty({
    description: 'Feed items',
    type: [FeedItemDto],
  })
  items: FeedItemDto[];

  @ApiProperty({
    description: 'Next page cursor',
    example: 'eyJpZCI6ImNsMTIzNDU2Nzg5MCJ9',
    required: false,
  })
  nextCursor?: string;

  @ApiProperty({
    description: 'Has more items',
    example: true,
  })
  hasMore: boolean;
}

export class FeedStatsDto {
  @ApiProperty({
    description: 'Total feed items',
    example: 1000,
  })
  totalItems: number;

  @ApiProperty({
    description: 'Pending items for moderation',
    example: 25,
  })
  pendingItems: number;

  @ApiProperty({
    description: 'Real items count',
    example: 600,
  })
  realItems: number;

  @ApiProperty({
    description: 'Fake items count',
    example: 375,
  })
  fakeItems: number;

  @ApiProperty({
    description: 'Items by type',
    example: { NEWS: 400, TWEET: 300, CLIP: 200, IMAGE: 100 },
  })
  itemsByType: Record<string, number>;

  @ApiProperty({
    description: 'Items by difficulty',
    example: { 1: 200, 2: 300, 3: 250, 4: 150, 5: 100 },
  })
  itemsByDifficulty: Record<number, number>;
}
