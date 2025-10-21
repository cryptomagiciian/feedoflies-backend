import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { UserInventory } from '@prisma/client';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async getInventory(userId: string): Promise<UserInventory> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      throw new NotFoundException('User inventory not found');
    }

    return inventory;
  }

  async addLootBoxes(userId: string, count: number): Promise<UserInventory> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      throw new NotFoundException('User inventory not found');
    }

    return this.prisma.userInventory.update({
      where: { userId },
      data: {
        lootBoxes: inventory.lootBoxes + count,
      },
    });
  }

  async removeLootBoxes(userId: string, count: number): Promise<UserInventory> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      throw new NotFoundException('User inventory not found');
    }

    const newCount = Math.max(0, inventory.lootBoxes - count);

    return this.prisma.userInventory.update({
      where: { userId },
      data: {
        lootBoxes: newCount,
      },
    });
  }

  async addTokens(userId: string, amount: number): Promise<UserInventory> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      throw new NotFoundException('User inventory not found');
    }

    return this.prisma.userInventory.update({
      where: { userId },
      data: {
        tokens: inventory.tokens + amount,
      },
    });
  }

  async removeTokens(userId: string, amount: number): Promise<UserInventory> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      throw new NotFoundException('User inventory not found');
    }

    const newAmount = Math.max(0, inventory.tokens - amount);

    return this.prisma.userInventory.update({
      where: { userId },
      data: {
        tokens: newAmount,
      },
    });
  }

  async hasEnoughTokens(userId: string, amount: number): Promise<boolean> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      return false;
    }

    return inventory.tokens >= amount;
  }

  async hasLootBoxes(userId: string, count: number = 1): Promise<boolean> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      return false;
    }

    return inventory.lootBoxes >= count;
  }

  async getInventoryValue(userId: string): Promise<{ tokens: number; lootBoxes: number; estimatedValue: number }> {
    const inventory = await this.prisma.userInventory.findUnique({
      where: { userId },
    });

    if (!inventory) {
      throw new NotFoundException('User inventory not found');
    }

    // Estimate loot box value (this could be more sophisticated)
    const estimatedLootBoxValue = inventory.lootBoxes * 100; // Assume 100 tokens per loot box
    const estimatedValue = inventory.tokens + estimatedLootBoxValue;

    return {
      tokens: inventory.tokens,
      lootBoxes: inventory.lootBoxes,
      estimatedValue,
    };
  }
}
