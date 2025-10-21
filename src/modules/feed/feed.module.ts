import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { FeedController } from './feed.controller';
import { FeedService } from './feed.service';
import { IngestionService } from './ingestion.service';
import { ModerationService } from './moderation.service';
import { FeedProcessor } from './feed.processor';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'feed-ingestion',
    }),
    BullModule.registerQueue({
      name: 'feed-moderation',
    }),
  ],
  controllers: [FeedController],
  providers: [
    FeedService,
    IngestionService,
    ModerationService,
    FeedProcessor,
  ],
  exports: [FeedService, IngestionService, ModerationService],
})
export class FeedModule {}
