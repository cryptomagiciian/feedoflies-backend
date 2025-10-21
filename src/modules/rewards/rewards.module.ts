import { Module } from '@nestjs/common';
import { RewardsController } from './rewards.controller';
import { RewardsService } from './rewards.service';
import { LootBoxService } from './loot-box.service';
import { TokenAdapterService } from './token-adapter.service';

@Module({
  controllers: [RewardsController],
  providers: [RewardsService, LootBoxService, TokenAdapterService],
  exports: [RewardsService, LootBoxService, TokenAdapterService],
})
export class RewardsModule {}
