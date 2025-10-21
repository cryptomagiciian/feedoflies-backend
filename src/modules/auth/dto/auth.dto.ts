import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, IsNotEmpty, IsOptional, MinLength } from 'class-validator';
import { z } from 'zod';

// Zod schemas for validation
export const SendMagicLinkSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export const VerifyMagicLinkSchema = z.object({
  token: z.string().min(1, 'Token is required'),
});

export const WalletAuthSchema = z.object({
  wallet: z.string().min(1, 'Wallet address is required'),
  signature: z.string().min(1, 'Signature is required'),
  message: z.string().min(1, 'Message is required'),
  handle: z.string().min(3, 'Handle must be at least 3 characters').max(20, 'Handle must be at most 20 characters').optional(),
});

// DTOs for Swagger documentation
export class SendMagicLinkDto {
  @ApiProperty({
    description: 'Email address to send magic link to',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'Invalid email address' })
  email: string;
}

export class VerifyMagicLinkDto {
  @ApiProperty({
    description: 'Magic link token from email',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class WalletAuthDto {
  @ApiProperty({
    description: 'Wallet address',
    example: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
  })
  @IsString()
  @IsNotEmpty()
  wallet: string;

  @ApiProperty({
    description: 'Signed message signature',
    example: '0x1234567890abcdef...',
  })
  @IsString()
  @IsNotEmpty()
  signature: string;

  @ApiProperty({
    description: 'Original message that was signed',
    example: 'Sign this message to connect your wallet to The Feed Lies',
  })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiProperty({
    description: 'User handle (optional, will be generated if not provided)',
    example: 'crypto_trader_123',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MinLength(3)
  handle?: string;
}

export class AuthResponseDto {
  @ApiProperty({
    description: 'JWT access token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({
    description: 'User profile information',
  })
  user: {
    id: string;
    handle: string;
    email?: string;
    wallet?: string;
    avatarUrl?: string;
    createdAt: Date;
  };
}

export class ProfileResponseDto {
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
    description: 'User email (if available)',
    example: 'user@example.com',
    required: false,
  })
  email?: string;

  @ApiProperty({
    description: 'Wallet address (if connected)',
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
}
