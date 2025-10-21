import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { BattlesController } from './battles.controller';
import { BattlesService } from './battles.service';
import { BattleProcessor } from './battle.processor';
import { SocketModule } from '../../common/socket/socket.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'battle-settlement',
    }),
    SocketModule,
  ],
  controllers: [BattlesController],
  providers: [BattlesService, BattleProcessor],
  exports: [BattlesService],
})
export class BattlesModule {}
