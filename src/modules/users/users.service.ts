import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { UpdateProfileDto } from './dto/users.dto';
import { User } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        stats: true,
        inventory: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateProfile(userId: string, updateProfileDto: UpdateProfileDto): Promise<User> {
    const { handle, avatarUrl } = updateProfileDto;

    // Check if handle is already taken (if provided)
    if (handle) {
      const existingUser = await this.prisma.user.findUnique({
        where: { handle },
      });

      if (existingUser && existingUser.id !== userId) {
        throw new ConflictException('Handle is already taken');
      }
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(handle && { handle }),
        ...(avatarUrl && { avatarUrl }),
      },
      include: {
        stats: true,
        inventory: true,
      },
    });

    return user;
  }

  async getUser(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        stats: true,
        inventory: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async getUserByHandle(handle: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { handle },
      include: {
        stats: true,
        inventory: true,
      },
    });
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        stats: true,
        inventory: true,
      },
    });
  }

  async getUserByWallet(wallet: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { wallet },
      include: {
        stats: true,
        inventory: true,
      },
    });
  }

  async searchUsers(query: string, limit: number = 10): Promise<User[]> {
    return this.prisma.user.findMany({
      where: {
        OR: [
          { handle: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
        ],
      },
      take: limit,
      include: {
        stats: true,
      },
    });
  }

  async getRecentUsers(limit: number = 10): Promise<User[]> {
    return this.prisma.user.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        stats: true,
      },
    });
  }

  async deleteUser(userId: string): Promise<void> {
    await this.prisma.user.delete({
      where: { id: userId },
    });
  }

  async getUserActivity(userId: string, limit: number = 20) {
    const [guesses, battles] = await Promise.all([
      this.prisma.guess.findMany({
        where: { userId },
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          feedItem: {
            select: {
              id: true,
              type: true,
              title: true,
              text: true,
              truth: true,
            },
          },
        },
      }),
      this.prisma.battle.findMany({
        where: {
          OR: [{ aId: userId }, { bId: userId }],
        },
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          a: { select: { id: true, handle: true } },
          b: { select: { id: true, handle: true } },
        },
      }),
    ]);

    return {
      guesses,
      battles,
    };
  }
}
