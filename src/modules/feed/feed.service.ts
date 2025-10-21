import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { GetFeedDto, SubmitFakeDto, FeedResponseDto, FeedStatsDto } from './dto/feed.dto';
import { FeedType, TruthType } from '@prisma/client';

@Injectable()
export class FeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getNextFeed(userId: string, getFeedDto: GetFeedDto): Promise<FeedResponseDto> {
    const { cursor, mode = 'solo', categories, difficulty } = getFeedDto;
    
    // Parse categories
    const categoryArray = categories ? categories.split(',').map(c => c.trim()) : [];
    
    // Build where clause
    const where: any = {
      truth: { not: 'PENDING' }, // Only show verified items
    };

    if (categoryArray.length > 0) {
      where.categories = { hasSome: categoryArray };
    }

    if (difficulty) {
      where.difficulty = difficulty;
    }

    // For Daily Drop mode, only show items that are revealed
    if (mode === 'drop') {
      where.revealedAt = { not: null };
    }

    // For Creator Room mode, we'd filter by room-specific items
    // This would be implemented when creator rooms are set up

    // Get items with cursor-based pagination
    const items = await this.prisma.feedItem.findMany({
      where,
      take: 10,
      ...(cursor && {
        cursor: { id: cursor },
        skip: 1,
      }),
      orderBy: [
        { difficulty: 'asc' },
        { createdAt: 'desc' },
      ],
      select: {
        id: true,
        type: true,
        title: true,
        text: true,
        sourceUrl: true,
        author: true,
        mediaUrl: true,
        truth: true,
        difficulty: true,
        categories: true,
        createdAt: true,
        totalGuesses: true,
        correctRate: true,
      },
    });

    // Check if there are more items
    const hasMore = items.length === 10;
    const nextCursor = hasMore ? items[items.length - 1].id : undefined;

    return {
      items,
      nextCursor,
      hasMore,
    };
  }

  async submitFake(userId: string, submitFakeDto: SubmitFakeDto) {
    const { type, title, text, sourceUrl, author, mediaUrl, categories, difficulty } = submitFakeDto;

    // Check rate limiting for fake submissions
    const submissionKey = `fake_submission:${userId}`;
    const submissionCount = await this.redis.get(submissionKey);
    
    if (submissionCount && parseInt(submissionCount) >= 5) {
      throw new BadRequestException('Too many fake submissions. Please wait before submitting again.');
    }

    // Increment submission count
    await this.redis.incr(submissionKey);
    await this.redis.expire(submissionKey, 3600); // 1 hour

    const feedItem = await this.prisma.feedItem.create({
      data: {
        type,
        title,
        text,
        sourceUrl,
        author,
        mediaUrl,
        categories,
        difficulty,
        truth: 'PENDING', // Needs moderation
      },
    });

    return {
      id: feedItem.id,
      message: 'Fake item submitted for moderation',
    };
  }

  async getFeedItem(id: string) {
    const feedItem = await this.prisma.feedItem.findUnique({
      where: { id },
      include: {
        verification: true,
      },
    });

    if (!feedItem) {
      throw new NotFoundException('Feed item not found');
    }

    return feedItem;
  }

  async getFeedStats(): Promise<FeedStatsDto> {
    const [
      totalItems,
      pendingItems,
      realItems,
      fakeItems,
      itemsByType,
      itemsByDifficulty,
    ] = await Promise.all([
      this.prisma.feedItem.count(),
      this.prisma.feedItem.count({ where: { truth: 'PENDING' } }),
      this.prisma.feedItem.count({ where: { truth: 'REAL' } }),
      this.prisma.feedItem.count({ where: { truth: 'FAKE' } }),
      this.getItemsByType(),
      this.getItemsByDifficulty(),
    ]);

    return {
      totalItems,
      pendingItems,
      realItems,
      fakeItems,
      itemsByType,
      itemsByDifficulty,
    };
  }

  async getCategories(): Promise<string[]> {
    // Get all unique categories from feed items
    const items = await this.prisma.feedItem.findMany({
      select: { categories: true },
    });

    const allCategories = items.flatMap(item => item.categories);
    const uniqueCategories = [...new Set(allCategories)].sort();

    return uniqueCategories;
  }

  async updateGuessStats(feedItemId: string, isCorrect: boolean) {
    const feedItem = await this.prisma.feedItem.findUnique({
      where: { id: feedItemId },
    });

    if (!feedItem) {
      return;
    }

    const newTotalGuesses = feedItem.totalGuesses + 1;
    const newCorrectGuesses = Math.round(feedItem.correctRate * feedItem.totalGuesses) + (isCorrect ? 1 : 0);
    const newCorrectRate = newCorrectGuesses / newTotalGuesses;

    await this.prisma.feedItem.update({
      where: { id: feedItemId },
      data: {
        totalGuesses: newTotalGuesses,
        correctRate: newCorrectRate,
      },
    });
  }

  async getItemsByType(): Promise<Record<string, number>> {
    const items = await this.prisma.feedItem.groupBy({
      by: ['type'],
      _count: { type: true },
    });

    return items.reduce((acc, item) => {
      acc[item.type] = item._count.type;
      return acc;
    }, {} as Record<string, number>);
  }

  async getItemsByDifficulty(): Promise<Record<number, number>> {
    const items = await this.prisma.feedItem.groupBy({
      by: ['difficulty'],
      _count: { difficulty: true },
    });

    return items.reduce((acc, item) => {
      acc[item.difficulty] = item._count.difficulty;
      return acc;
    }, {} as Record<number, number>);
  }

  async getRandomItems(count: number = 1, excludeIds: string[] = []): Promise<any[]> {
    const where: any = {
      truth: { not: 'PENDING' },
    };

    if (excludeIds.length > 0) {
      where.id = { notIn: excludeIds };
    }

    return this.prisma.feedItem.findMany({
      where,
      take: count,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getItemsForDailyDrop(): Promise<any[]> {
    // Get items that haven't been revealed yet for daily drop
    return this.prisma.feedItem.findMany({
      where: {
        truth: { not: 'PENDING' },
        revealedAt: null,
      },
      take: 10,
      orderBy: { createdAt: 'desc' },
    });
  }

  async markItemsAsRevealed(itemIds: string[]): Promise<void> {
    await this.prisma.feedItem.updateMany({
      where: { id: { in: itemIds } },
      data: { revealedAt: new Date() },
    });
  }
}
