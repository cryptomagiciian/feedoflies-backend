import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/database/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { EmailService } from './email.service';
import { ethers } from 'ethers';
import { v4 as uuidv4 } from 'uuid';
import { User } from '@prisma/client';
import { SendMagicLinkDto, VerifyMagicLinkDto, WalletAuthDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  async sendMagicLink(email: string): Promise<{ message: string }> {
    // Check if user exists
    let user = await this.prisma.user.findUnique({
      where: { email },
    });

    // Create user if doesn't exist
    if (!user) {
      const handle = await this.generateUniqueHandle();
      user = await this.prisma.user.create({
        data: {
          email,
          handle,
        },
      });

      // Initialize user stats and inventory
      await this.prisma.userStats.create({
        data: { userId: user.id },
      });

      await this.prisma.userInventory.create({
        data: { userId: user.id },
      });
    }

    // Generate magic link token
    const token = uuidv4();
    const expiresIn = parseInt(this.configService.get('MAGIC_LINK_EXPIRY_MINUTES', '15')) * 60;

    // Store token in Redis
    await this.redis.set(`magic_link:${token}`, user.id, expiresIn);

    // Send email
    await this.emailService.sendMagicLink(email, token);

    return { message: 'Magic link sent to your email' };
  }

  async verifyMagicLink(token: string): Promise<{ accessToken: string; user: Partial<User> }> {
    // Get user ID from Redis
    const userId = await this.redis.get(`magic_link:${token}`);
    if (!userId) {
      throw new UnauthorizedException('Invalid or expired magic link');
    }

    // Get user
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Delete used token
    await this.redis.del(`magic_link:${token}`);

    // Create session and JWT
    const session = await this.createSession(user.id);
    const accessToken = this.generateJwtToken(user, session.jwtId);

    return {
      accessToken,
      user: {
        id: user.id,
        handle: user.handle,
        email: user.email,
        wallet: user.wallet,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      },
    };
  }

  async connectWallet(walletAuthDto: WalletAuthDto): Promise<{ accessToken: string; user: Partial<User> }> {
    const { wallet, signature, message, handle } = walletAuthDto;

    // Verify signature
    const isValidSignature = this.verifyWalletSignature(wallet, signature, message);
    if (!isValidSignature) {
      throw new BadRequestException('Invalid signature');
    }

    // Check if wallet is already connected
    const existingUser = await this.prisma.user.findUnique({
      where: { wallet },
    });

    if (existingUser) {
      // User exists, create session
      const session = await this.createSession(existingUser.id);
      const accessToken = this.generateJwtToken(existingUser, session.jwtId);

      return {
        accessToken,
        user: {
          id: existingUser.id,
          handle: existingUser.handle,
          email: existingUser.email,
          wallet: existingUser.wallet,
          avatarUrl: existingUser.avatarUrl,
          createdAt: existingUser.createdAt,
        },
      };
    }

    // Create new user
    const userHandle = handle || await this.generateUniqueHandle();
    
    const user = await this.prisma.user.create({
      data: {
        wallet,
        handle: userHandle,
      },
    });

    // Initialize user stats and inventory
    await this.prisma.userStats.create({
      data: { userId: user.id },
    });

    await this.prisma.userInventory.create({
      data: { userId: user.id },
    });

    // Create session and JWT
    const session = await this.createSession(user.id);
    const accessToken = this.generateJwtToken(user, session.jwtId);

    return {
      accessToken,
      user: {
        id: user.id,
        handle: user.handle,
        email: user.email,
        wallet: user.wallet,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      },
    };
  }

  async logout(userId: string): Promise<{ message: string }> {
    // Get user's active sessions
    const sessions = await this.prisma.session.findMany({
      where: { userId },
    });

    // Delete all sessions
    for (const session of sessions) {
      await this.redis.del(`session:${session.jwtId}`);
    }

    await this.prisma.session.deleteMany({
      where: { userId },
    });

    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string): Promise<Partial<User>> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        stats: true,
        inventory: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return {
      id: user.id,
      handle: user.handle,
      email: user.email,
      wallet: user.wallet,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    };
  }

  async refreshToken(userId: string): Promise<{ accessToken: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Create new session
    const session = await this.createSession(userId);
    const accessToken = this.generateJwtToken(user, session.jwtId);

    return { accessToken };
  }

  async validateUser(userId: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
    });
  }

  async validateSession(jwtId: string): Promise<boolean> {
    const exists = await this.redis.exists(`session:${jwtId}`);
    return exists;
  }

  private async createSession(userId: string) {
    const jwtId = uuidv4();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const session = await this.prisma.session.create({
      data: {
        userId,
        jwtId,
        expiresAt,
      },
    });

    // Store session in Redis
    await this.redis.set(`session:${jwtId}`, userId, 7 * 24 * 60 * 60);

    return session;
  }

  private generateJwtToken(user: User, jwtId: string): string {
    const payload = {
      sub: user.id,
      handle: user.handle,
      email: user.email,
      wallet: user.wallet,
      jti: jwtId,
    };

    return this.jwtService.sign(payload);
  }

  private verifyWalletSignature(wallet: string, signature: string, message: string): boolean {
    try {
      const recoveredAddress = ethers.verifyMessage(message, signature);
      return recoveredAddress.toLowerCase() === wallet.toLowerCase();
    } catch (error) {
      return false;
    }
  }

  private async generateUniqueHandle(): Promise<string> {
    const adjectives = ['crypto', 'digital', 'smart', 'quick', 'sharp', 'wise', 'bold', 'bright'];
    const nouns = ['trader', 'player', 'gamer', 'hunter', 'seeker', 'master', 'legend', 'hero'];
    
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
      const noun = nouns[Math.floor(Math.random() * nouns.length)];
      const number = Math.floor(Math.random() * 9999) + 1;
      const handle = `${adjective}_${noun}_${number}`;

      const exists = await this.prisma.user.findUnique({
        where: { handle },
      });

      if (!exists) {
        return handle;
      }

      attempts++;
    }

    // Fallback to UUID-based handle
    return `player_${uuidv4().substring(0, 8)}`;
  }
}
