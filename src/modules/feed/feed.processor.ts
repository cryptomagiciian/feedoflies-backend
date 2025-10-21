import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { IngestionService } from './ingestion.service';

@Processor('feed-ingestion')
export class FeedProcessor {
  private readonly logger = new Logger(FeedProcessor.name);

  constructor(private readonly ingestionService: IngestionService) {}

  @Process('ingest-news')
  async handleNewsIngestion(job: Job) {
    this.logger.log('Processing news ingestion job...');
    try {
      await this.ingestionService.ingestNewsAPI();
      this.logger.log('News ingestion completed successfully');
    } catch (error) {
      this.logger.error('News ingestion failed:', error);
      throw error;
    }
  }

  @Process('ingest-twitter')
  async handleTwitterIngestion(job: Job) {
    this.logger.log('Processing Twitter ingestion job...');
    try {
      await this.ingestionService.ingestTwitter();
      this.logger.log('Twitter ingestion completed successfully');
    } catch (error) {
      this.logger.error('Twitter ingestion failed:', error);
      throw error;
    }
  }

  @Process('generate-fakes')
  async handleFakeGeneration(job: Job) {
    this.logger.log('Processing fake generation job...');
    try {
      await this.ingestionService.generateFakes();
      this.logger.log('Fake generation completed successfully');
    } catch (error) {
      this.logger.error('Fake generation failed:', error);
      throw error;
    }
  }
}

@Processor('feed-moderation')
export class ModerationProcessor {
  private readonly logger = new Logger(ModerationProcessor.name);

  @Process('auto-moderate')
  async handleAutoModeration(job: Job) {
    this.logger.log('Processing auto-moderation job...');
    
    const { feedItemId, content } = job.data;
    
    try {
      // Simple auto-moderation logic
      const isLikelyFake = this.detectFakeContent(content);
      
      this.logger.log(`Auto-moderation result for item ${feedItemId}: ${isLikelyFake ? 'FAKE' : 'REAL'}`);
      
      return {
        feedItemId,
        suggestedTruth: isLikelyFake ? 'FAKE' : 'REAL',
        confidence: 0.7, // Placeholder confidence score
      };
    } catch (error) {
      this.logger.error('Auto-moderation failed:', error);
      throw error;
    }
  }

  private detectFakeContent(content: string): boolean {
    const lowerContent = content.toLowerCase();
    
    // Simple heuristics for fake content detection
    const fakeIndicators = [
      'breaking news',
      'exclusive',
      'sources say',
      'insider reports',
      'leaked information',
      'unconfirmed reports',
      'rumors suggest',
    ];
    
    const fakeCount = fakeIndicators.filter(indicator => 
      lowerContent.includes(indicator)
    ).length;
    
    return fakeCount >= 2;
  }
}
