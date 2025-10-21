import { Module } from '@nestjs/common';
import { GuessingController } from './guessing.controller';
import { GuessingService } from './guessing.service';
import { ScoringService } from './scoring.service';
import { StreaksService } from './streaks.service';

@Module({
  controllers: [GuessingController],
  providers: [GuessingService, ScoringService, StreaksService],
  exports: [GuessingService, ScoringService, StreaksService],
})
export class GuessingModule {}
