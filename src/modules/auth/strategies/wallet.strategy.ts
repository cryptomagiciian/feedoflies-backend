import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import { AuthService } from '../auth.service';

@Injectable()
export class WalletStrategy extends PassportStrategy(Strategy, 'wallet') {
  constructor(private readonly authService: AuthService) {
    super();
  }

  async validate(req: any): Promise<any> {
    const { wallet, signature, message, handle } = req.body;
    
    if (!wallet || !signature || !message) {
      throw new Error('Wallet, signature, and message are required');
    }

    const result = await this.authService.connectWallet({
      wallet,
      signature,
      message,
      handle,
    });
    
    return result.user;
  }
}
