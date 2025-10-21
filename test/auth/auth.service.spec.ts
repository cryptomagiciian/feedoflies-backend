import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService } from '../../src/modules/auth/auth.service';
import { PrismaService } from '../../src/common/database/prisma.service';
import { RedisService } from '../../src/common/redis/redis.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { EmailService } from '../../src/modules/auth/email.service';

describe('AuthService', () => {
  let authService: AuthService;
  let prismaService: PrismaService;
  let redisService: RedisService;
  let jwtService: JwtService;
  let configService: ConfigService;
  let emailService: EmailService;

  beforeEach(() => {
    // Mock dependencies
    prismaService = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
        findFirst: vi.fn(),
      },
      userStats: {
        create: vi.fn(),
      },
      userInventory: {
        create: vi.fn(),
      },
      session: {
        create: vi.fn(),
        findMany: vi.fn(),
        deleteMany: vi.fn(),
      },
    } as any;

    redisService = {
      set: vi.fn(),
      get: vi.fn(),
      del: vi.fn(),
      exists: vi.fn(),
    } as any;

    jwtService = {
      verify: vi.fn(),
      sign: vi.fn(),
    } as any;

    configService = {
      get: vi.fn(),
    } as any;

    emailService = {
      sendMagicLink: vi.fn(),
    } as any;

    authService = new AuthService(
      prismaService,
      redisService,
      jwtService,
      configService,
      emailService,
    );
  });

  describe('sendMagicLink', () => {
    it('should send magic link to existing user', async () => {
      const email = 'test@example.com';
      const existingUser = { id: 'user1', email, handle: 'testuser' };

      vi.mocked(prismaService.user.findUnique).mockResolvedValue(existingUser);
      vi.mocked(redisService.set).mockResolvedValue(undefined);
      vi.mocked(emailService.sendMagicLink).mockResolvedValue(undefined);

      const result = await authService.sendMagicLink(email);

      expect(result.message).toBe('Magic link sent to your email');
      expect(redisService.set).toHaveBeenCalled();
      expect(emailService.sendMagicLink).toHaveBeenCalledWith(email, expect.any(String));
    });

    it('should create new user and send magic link', async () => {
      const email = 'new@example.com';
      const newUser = { id: 'user2', email, handle: 'newuser' };

      vi.mocked(prismaService.user.findUnique).mockResolvedValue(null);
      vi.mocked(prismaService.user.create).mockResolvedValue(newUser);
      vi.mocked(prismaService.userStats.create).mockResolvedValue({} as any);
      vi.mocked(prismaService.userInventory.create).mockResolvedValue({} as any);
      vi.mocked(redisService.set).mockResolvedValue(undefined);
      vi.mocked(emailService.sendMagicLink).mockResolvedValue(undefined);

      const result = await authService.sendMagicLink(email);

      expect(result.message).toBe('Magic link sent to your email');
      expect(prismaService.user.create).toHaveBeenCalled();
      expect(prismaService.userStats.create).toHaveBeenCalled();
      expect(prismaService.userInventory.create).toHaveBeenCalled();
    });
  });

  describe('verifyMagicLink', () => {
    it('should verify valid magic link', async () => {
      const token = 'valid-token';
      const userId = 'user1';
      const user = { id: userId, handle: 'testuser', email: 'test@example.com' };
      const session = { id: 'session1', jwtId: 'jwt1' };

      vi.mocked(redisService.get).mockResolvedValue(userId);
      vi.mocked(prismaService.user.findUnique).mockResolvedValue(user as any);
      vi.mocked(redisService.del).mockResolvedValue(undefined);
      vi.mocked(prismaService.session.create).mockResolvedValue(session as any);
      vi.mocked(redisService.set).mockResolvedValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('jwt-token');

      const result = await authService.verifyMagicLink(token);

      expect(result.accessToken).toBe('jwt-token');
      expect(result.user.id).toBe(userId);
      expect(redisService.del).toHaveBeenCalledWith(`magic_link:${token}`);
    });

    it('should throw error for invalid magic link', async () => {
      vi.mocked(redisService.get).mockResolvedValue(null);

      await expect(authService.verifyMagicLink('invalid-token')).rejects.toThrow('Invalid or expired magic link');
    });
  });

  describe('connectWallet', () => {
    it('should connect wallet for new user', async () => {
      const walletAuthDto = {
        wallet: '0x1234567890abcdef',
        signature: '0xsignature',
        message: 'Sign this message',
        handle: 'walletuser',
      };

      vi.mocked(prismaService.user.findUnique).mockResolvedValue(null);
      vi.mocked(prismaService.user.create).mockResolvedValue({
        id: 'user1',
        wallet: walletAuthDto.wallet,
        handle: walletAuthDto.handle,
      } as any);
      vi.mocked(prismaService.userStats.create).mockResolvedValue({} as any);
      vi.mocked(prismaService.userInventory.create).mockResolvedValue({} as any);
      vi.mocked(prismaService.session.create).mockResolvedValue({ id: 'session1', jwtId: 'jwt1' } as any);
      vi.mocked(redisService.set).mockResolvedValue(undefined);
      vi.mocked(jwtService.sign).mockReturnValue('jwt-token');

      const result = await authService.connectWallet(walletAuthDto);

      expect(result.accessToken).toBe('jwt-token');
      expect(result.user.wallet).toBe(walletAuthDto.wallet);
    });

    it('should throw error for invalid signature', async () => {
      const walletAuthDto = {
        wallet: '0x1234567890abcdef',
        signature: '0xinvalid',
        message: 'Sign this message',
      };

      await expect(authService.connectWallet(walletAuthDto)).rejects.toThrow('Invalid signature');
    });
  });

  describe('logout', () => {
    it('should logout user and delete sessions', async () => {
      const userId = 'user1';
      const sessions = [
        { id: 'session1', jwtId: 'jwt1' },
        { id: 'session2', jwtId: 'jwt2' },
      ];

      vi.mocked(prismaService.session.findMany).mockResolvedValue(sessions as any);
      vi.mocked(redisService.del).mockResolvedValue(undefined);
      vi.mocked(prismaService.session.deleteMany).mockResolvedValue({ count: 2 } as any);

      const result = await authService.logout(userId);

      expect(result.message).toBe('Logged out successfully');
      expect(prismaService.session.deleteMany).toHaveBeenCalledWith({ where: { userId } });
    });
  });

  describe('getProfile', () => {
    it('should return user profile', async () => {
      const userId = 'user1';
      const user = {
        id: userId,
        handle: 'testuser',
        email: 'test@example.com',
        stats: { xp: 100 },
        inventory: { tokens: 50 },
      };

      vi.mocked(prismaService.user.findUnique).mockResolvedValue(user as any);

      const result = await authService.getProfile(userId);

      expect(result.id).toBe(userId);
      expect(result.handle).toBe('testuser');
    });

    it('should throw error for non-existent user', async () => {
      vi.mocked(prismaService.user.findUnique).mockResolvedValue(null);

      await expect(authService.getProfile('nonexistent')).rejects.toThrow('User not found');
    });
  });
});
