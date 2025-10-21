import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { PrismaService } from '../../common/database/prisma.service';
import { StatsService } from '../users/stats.service';
import { InventoryService } from '../users/inventory.service';
import { ScoringService } from '../guessing/scoring.service';

@Processor('battle-settlement')
export class BattleProcessor {
  private readonly logger = new Logger(BattleProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly statsService: StatsService,
    private readonly inventoryService: InventoryService,
    private readonly scoringService: ScoringService,
  ) {}

  @Process('settle-battle')
  async handleBattleSettlement(job: Job) {
    const { battleId, winnerId, aScore, bScore, stake } = job.data;
    
    this.logger.log(`Settling battle ${battleId}...`);

    try {
      const battle = await this.prisma.battle.findUnique({
        where: { id: battleId },
        include: {
          a: { select: { id: true, handle: true } },
          b: { select: { id: true, handle: true } },
        },
      });

      if (!battle) {
        this.logger.error(`Battle ${battleId} not found`);
        return;
      }

      // Calculate XP rewards
      const winnerXpGained = Math.max(50, Math.round(aScore + bScore) * 0.1);
      const loserXpGained = Math.max(20, Math.round(Math.min(aScore, bScore)) * 0.05);

      // Update user stats
      await Promise.all([
        this.statsService.updateGuessStats(battle.aId, aScore > bScore, winnerXpGained),
        this.statsService.updateGuessStats(battle.bId, bScore > aScore, loserXpGained),
      ]);

      // Calculate ELO changes
      const aEloChange = this.scoringService.calculateEloChange(
        battle.a?.id === winnerId ? 1200 : 1000,
        battle.b?.id === winnerId ? 1200 : 1000,
        aScore > bScore,
      );

      const bEloChange = this.scoringService.calculateEloChange(
        battle.b?.id === winnerId ? 1200 : 1000,
        battle.a?.id === winnerId ? 1200 : 1000,
        bScore > aScore,
      );

      // Update ELO ratings
      await Promise.all([
        this.statsService.updateElo(battle.aId, aEloChange),
        this.statsService.updateElo(battle.bId, bEloChange),
      ]);

      // Handle token rewards
      if (stake > 0 && winnerId) {
        const totalWinnings = stake * 2; // Winner gets both stakes
        await this.inventoryService.addTokens(winnerId, totalWinnings);
      } else if (stake > 0) {
        // Draw - return stakes
        await Promise.all([
          this.inventoryService.addTokens(battle.aId, stake),
          this.inventoryService.addTokens(battle.bId, stake),
        ]);
      }

      this.logger.log(`Battle ${battleId} settled successfully`);
      this.logger.log(`Winner: ${winnerId || 'Draw'}, Scores: ${aScore} vs ${bScore}`);

    } catch (error) {
      this.logger.error(`Failed to settle battle ${battleId}:`, error);
      throw error;
    }
  }
}
