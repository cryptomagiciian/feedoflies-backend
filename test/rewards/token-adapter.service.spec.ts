import { describe, it, expect, beforeEach } from 'vitest';
import { TokenAdapterService, MockTokenAdapter } from '../../src/modules/rewards/token-adapter.service';

describe('TokenAdapterService', () => {
  let tokenAdapterService: TokenAdapterService;

  beforeEach(() => {
    tokenAdapterService = new TokenAdapterService({} as any);
  });

  describe('MockTokenAdapter', () => {
    let mockAdapter: MockTokenAdapter;

    beforeEach(() => {
      mockAdapter = new MockTokenAdapter();
    });

    describe('getBalance', () => {
      it('should return 0 for new wallet', async () => {
        const balance = await mockAdapter.getBalance('0x123');
        expect(balance).toBe(0);
      });

      it('should return set balance', async () => {
        mockAdapter.setBalance('0x123', 1000);
        const balance = await mockAdapter.getBalance('0x123');
        expect(balance).toBe(1000);
      });
    });

    describe('holdEscrow', () => {
      it('should hold tokens in escrow', async () => {
        mockAdapter.setBalance('0x123', 1000);
        
        const txId = await mockAdapter.holdEscrow('0x123', 100);
        
        expect(txId).toMatch(/^mock_escrow_/);
        expect(await mockAdapter.getBalance('0x123')).toBe(900);
        expect(mockAdapter.getEscrow('0x123')).toBe(100);
      });

      it('should throw error for insufficient balance', async () => {
        mockAdapter.setBalance('0x123', 50);
        
        await expect(mockAdapter.holdEscrow('0x123', 100)).rejects.toThrow('Insufficient balance');
      });
    });

    describe('release', () => {
      it('should release tokens from escrow', async () => {
        mockAdapter.setBalance('0x123', 1000);
        await mockAdapter.holdEscrow('0x123', 100);
        
        const txId = await mockAdapter.release('0x123', 50);
        
        expect(txId).toMatch(/^mock_release_/);
        expect(await mockAdapter.getBalance('0x123')).toBe(950);
        expect(mockAdapter.getEscrow('0x123')).toBe(50);
      });

      it('should throw error for insufficient escrow', async () => {
        await expect(mockAdapter.release('0x123', 100)).rejects.toThrow('Insufficient escrow');
      });
    });

    describe('transfer', () => {
      it('should transfer tokens between wallets', async () => {
        mockAdapter.setBalance('0x123', 1000);
        mockAdapter.setBalance('0x456', 0);
        
        const txId = await mockAdapter.transfer('0x123', '0x456', 100);
        
        expect(txId).toMatch(/^mock_transfer_/);
        expect(await mockAdapter.getBalance('0x123')).toBe(900);
        expect(await mockAdapter.getBalance('0x456')).toBe(100);
      });

      it('should throw error for insufficient balance', async () => {
        mockAdapter.setBalance('0x123', 50);
        
        await expect(mockAdapter.transfer('0x123', '0x456', 100)).rejects.toThrow('Insufficient balance');
      });
    });
  });
});
