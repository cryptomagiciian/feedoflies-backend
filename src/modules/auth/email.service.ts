import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransporter({
      host: this.configService.get('SMTP_HOST', 'smtp.gmail.com'),
      port: this.configService.get('SMTP_PORT', 587),
      secure: false,
      auth: {
        user: this.configService.get('SMTP_USER'),
        pass: this.configService.get('SMTP_PASS'),
      },
    });
  }

  async sendMagicLink(email: string, token: string): Promise<void> {
    const baseUrl = this.configService.get('APP_URL', 'http://localhost:3000');
    const magicLinkUrl = `${baseUrl}/auth/verify?token=${token}`;

    const mailOptions = {
      from: this.configService.get('MAGIC_LINK_FROM_EMAIL', 'noreply@feedoflies.com'),
      to: email,
      subject: 'Sign in to The Feed Lies',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Welcome to The Feed Lies!</h1>
          <p>Click the link below to sign in to your account:</p>
          <a href="${magicLinkUrl}" 
             style="display: inline-block; background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; margin: 16px 0;">
            Sign In
          </a>
          <p style="color: #666; font-size: 14px;">
            This link will expire in 15 minutes. If you didn't request this, please ignore this email.
          </p>
          <p style="color: #666; font-size: 14px;">
            If the button doesn't work, copy and paste this link into your browser:<br>
            <a href="${magicLinkUrl}">${magicLinkUrl}</a>
          </p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log(`Magic link sent to ${email}`);
    } catch (error) {
      this.logger.error(`Failed to send magic link to ${email}:`, error);
      throw error;
    }
  }

  async sendWelcomeEmail(email: string, handle: string): Promise<void> {
    const mailOptions = {
      from: this.configService.get('MAGIC_LINK_FROM_EMAIL', 'noreply@feedoflies.com'),
      to: email,
      subject: 'Welcome to The Feed Lies!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Welcome to The Feed Lies, ${handle}!</h1>
          <p>You've successfully joined the ultimate truth vs. lies guessing game.</p>
          <h2>How to Play:</h2>
          <ul>
            <li>Guess whether news items, tweets, or clips are REAL or FAKE</li>
            <li>Answer quickly for bonus points</li>
            <li>Build streaks for multipliers</li>
            <li>Battle other players in real-time</li>
            <li>Earn XP and unlock rewards</li>
          </ul>
          <p>Ready to start? <a href="${this.configService.get('APP_URL', 'http://localhost:3000')}">Play now!</a></p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log(`Welcome email sent to ${email}`);
    } catch (error) {
      this.logger.error(`Failed to send welcome email to ${email}:`, error);
    }
  }
}
