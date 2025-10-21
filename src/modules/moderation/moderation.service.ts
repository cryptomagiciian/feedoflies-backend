import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { VerifyItemDto } from '../feed/dto/feed.dto';
import { TruthType } from '@prisma/client';

@Injectable()
export class ModerationService {
  constructor(private readonly prisma: PrismaService) {}

  async getPendingItems(limit: number = 20) {
    return this.prisma.feedItem.findMany({
      where: { truth: 'PENDING' },
      take: limit,
      orderBy: { createdAt: 'asc' },
      include: {
        verification: true,
      },
    });
  }

  async verifyItem(feedItemId: string, moderatorId: string, verifyItemDto: VerifyItemDto) {
    const { truth, sourceNotes, factLinks } = verifyItemDto;

    const feedItem = await this.prisma.feedItem.findUnique({
      where: { id: feedItemId },
    });

    if (!feedItem) {
      throw new NotFoundException('Feed item not found');
    }

    if (feedItem.truth !== 'PENDING') {
      throw new ForbiddenException('Item has already been verified');
    }

    // Update the feed item
    const updatedItem = await this.prisma.feedItem.update({
      where: { id: feedItemId },
      data: {
        truth,
        verifiedById: moderatorId,
      },
    });

    // Create or update verification record
    await this.prisma.verification.upsert({
      where: { feedItemId },
      update: {
        truth,
        sourceNotes,
        factLinks: factLinks || [],
        moderatorId,
      },
      create: {
        feedItemId,
        truth,
        sourceNotes,
        factLinks: factLinks || [],
        moderatorId,
      },
    });

    return {
      id: updatedItem.id,
      truth: updatedItem.truth,
      message: 'Item verified successfully',
    };
  }

  async getModerationStats() {
    const [
      totalPending,
      totalVerified,
      verifiedToday,
      averageVerificationTime,
    ] = await Promise.all([
      this.prisma.feedItem.count({ where: { truth: 'PENDING' } }),
      this.prisma.feedItem.count({ where: { truth: { not: 'PENDING' } } }),
      this.prisma.feedItem.count({
        where: {
          truth: { not: 'PENDING' },
          updatedAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
          },
        },
      }),
      this.getAverageVerificationTime(),
    ]);

    return {
      totalPending,
      totalVerified,
      verifiedToday,
      averageVerificationTime,
    };
  }

  async getModerationQueue() {
    return this.prisma.feedItem.findMany({
      where: { truth: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: {
        id: true,
        type: true,
        title: true,
        text: true,
        author: true,
        categories: true,
        difficulty: true,
        createdAt: true,
        totalGuesses: true,
      },
    });
  }

  async bulkVerifyItems(itemIds: string[], truth: TruthType, moderatorId: string) {
    const results = [];

    for (const itemId of itemIds) {
      try {
        const result = await this.verifyItem(itemId, moderatorId, { truth });
        results.push({ id: itemId, success: true, result });
      } catch (error) {
        results.push({ id: itemId, success: false, error: error.message });
      }
    }

    return results;
  }

  async getVerificationHistory(moderatorId?: string, limit: number = 50) {
    const where: any = {};
    if (moderatorId) {
      where.moderatorId = moderatorId;
    }

    return this.prisma.verification.findMany({
      where,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        feedItem: {
          select: {
            id: true,
            type: true,
            title: true,
            text: true,
          },
        },
        moderator: {
          select: {
            id: true,
            handle: true,
          },
        },
      },
    });
  }

  async flagItemForReview(feedItemId: string, reason: string, reporterId: string) {
    const feedItem = await this.prisma.feedItem.findUnique({
      where: { id: feedItemId },
    });

    if (!feedItem) {
      throw new NotFoundException('Feed item not found');
    }

    // In a real implementation, you'd have a separate flags table
    // For now, we'll just log the flag
    console.log(`Item ${feedItemId} flagged by ${reporterId}: ${reason}`);

    return {
      message: 'Item flagged for review',
    };
  }

  async getFlaggedItems() {
    // In a real implementation, this would query a flags table
    // For now, return empty array
    return [];
  }

  private async getAverageVerificationTime(): Promise<number> {
    const verifications = await this.prisma.verification.findMany({
      select: {
        createdAt: true,
        feedItem: {
          select: {
            createdAt: true,
          },
        },
      },
    });

    if (verifications.length === 0) {
      return 0;
    }

    const totalTime = verifications.reduce((sum, verification) => {
      const timeDiff = verification.createdAt.getTime() - verification.feedItem.createdAt.getTime();
      return sum + timeDiff;
    }, 0);

    return Math.round(totalTime / verifications.length / (1000 * 60)); // Average in minutes
  }
}
