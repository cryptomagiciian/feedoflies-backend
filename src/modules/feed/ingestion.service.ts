import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/database/prisma.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import axios from 'axios';
import { FeedType } from '@prisma/client';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @InjectQueue('feed-ingestion') private feedQueue: Queue,
  ) {}

  async startIngestion() {
    this.logger.log('Starting feed ingestion...');
    
    // Schedule regular ingestion jobs
    await this.feedQueue.add('ingest-news', {}, { repeat: { every: 30 * 60 * 1000 } }); // Every 30 minutes
    await this.feedQueue.add('ingest-twitter', {}, { repeat: { every: 15 * 60 * 1000 } }); // Every 15 minutes
    await this.feedQueue.add('generate-fakes', {}, { repeat: { every: 60 * 60 * 1000 } }); // Every hour
  }

  async ingestNewsAPI() {
    const apiKey = this.configService.get('FEED_NEWSAPI_KEY');
    if (!apiKey) {
      this.logger.warn('NewsAPI key not configured');
      return;
    }

    try {
      const response = await axios.get('https://newsapi.org/v2/top-headlines', {
        params: {
          apiKey,
          country: 'us',
          pageSize: 20,
          category: 'technology',
        },
      });

      const articles = response.data.articles;
      
      for (const article of articles) {
        await this.processNewsArticle(article);
      }

      this.logger.log(`Ingested ${articles.length} news articles`);
    } catch (error) {
      this.logger.error('Failed to ingest news:', error);
    }
  }

  async ingestTwitter() {
    const bearerToken = this.configService.get('TWITTER_BEARER_TOKEN');
    if (!bearerToken) {
      this.logger.warn('Twitter Bearer token not configured');
      return;
    }

    try {
      // This is a simplified example - real implementation would use Twitter API v2
      const response = await axios.get('https://api.twitter.com/2/tweets/search/recent', {
        headers: {
          Authorization: `Bearer ${bearerToken}`,
        },
        params: {
          query: 'crypto OR bitcoin OR ethereum',
          max_results: 20,
        },
      });

      const tweets = response.data.data;
      
      for (const tweet of tweets) {
        await this.processTweet(tweet);
      }

      this.logger.log(`Ingested ${tweets.length} tweets`);
    } catch (error) {
      this.logger.error('Failed to ingest tweets:', error);
    }
  }

  async generateFakes() {
    const openaiKey = this.configService.get('OPENAI_API_KEY');
    if (!openaiKey) {
      this.logger.warn('OpenAI API key not configured');
      return;
    }

    try {
      // Get some real items to base fakes on
      const realItems = await this.prisma.feedItem.findMany({
        where: { truth: 'REAL' },
        take: 5,
        orderBy: { createdAt: 'desc' },
      });

      for (const realItem of realItems) {
        await this.generateFakeFromReal(realItem);
      }

      this.logger.log(`Generated ${realItems.length} fake items`);
    } catch (error) {
      this.logger.error('Failed to generate fakes:', error);
    }
  }

  private async processNewsArticle(article: any) {
    const existingItem = await this.prisma.feedItem.findFirst({
      where: { sourceUrl: article.url },
    });

    if (existingItem) {
      return; // Already exists
    }

    const categories = this.categorizeContent(article.title + ' ' + (article.description || ''));
    const difficulty = this.calculateDifficulty(article.title, article.description);

    await this.prisma.feedItem.create({
      data: {
        type: 'NEWS',
        title: article.title,
        text: article.description,
        sourceUrl: article.url,
        author: article.author || article.source?.name,
        mediaUrl: article.urlToImage,
        truth: 'REAL', // NewsAPI articles are real
        difficulty,
        categories,
      },
    });
  }

  private async processTweet(tweet: any) {
    const existingItem = await this.prisma.feedItem.findFirst({
      where: { sourceUrl: `https://twitter.com/i/web/status/${tweet.id}` },
    });

    if (existingItem) {
      return; // Already exists
    }

    const categories = this.categorizeContent(tweet.text);
    const difficulty = this.calculateDifficulty(tweet.text);

    await this.prisma.feedItem.create({
      data: {
        type: 'TWEET',
        text: tweet.text,
        sourceUrl: `https://twitter.com/i/web/status/${tweet.id}`,
        author: tweet.author_id, // Would need to resolve to username
        truth: 'REAL', // Real tweets
        difficulty,
        categories,
      },
    });
  }

  private async generateFakeFromReal(realItem: any) {
    const openaiKey = this.configService.get('OPENAI_API_KEY');
    
    try {
      const response = await axios.post('https://api.openai.com/v1/chat/completions', {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a creative writer who creates plausible but fake news headlines and content. Make them believable but clearly false to someone who knows the topic well.',
          },
          {
            role: 'user',
            content: `Create a fake version of this ${realItem.type.toLowerCase()}: "${realItem.title || realItem.text}". Make it plausible but false. Include a title and brief description.`,
          },
        ],
        max_tokens: 200,
        temperature: 0.8,
      }, {
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          'Content-Type': 'application/json',
        },
      });

      const fakeContent = response.data.choices[0].message.content;
      const lines = fakeContent.split('\n');
      const title = lines[0].replace(/^["']|["']$/g, ''); // Remove quotes
      const text = lines.slice(1).join('\n').trim();

      const categories = this.categorizeContent(title + ' ' + text);
      const difficulty = this.calculateDifficulty(title, text);

      await this.prisma.feedItem.create({
        data: {
          type: realItem.type,
          title: title,
          text: text,
          author: 'AI Generated',
          truth: 'FAKE',
          difficulty,
          categories,
        },
      });
    } catch (error) {
      this.logger.error('Failed to generate fake content:', error);
    }
  }

  private categorizeContent(content: string): string[] {
    const categories: string[] = [];
    const lowerContent = content.toLowerCase();

    if (lowerContent.includes('crypto') || lowerContent.includes('bitcoin') || lowerContent.includes('ethereum')) {
      categories.push('crypto');
    }
    if (lowerContent.includes('politics') || lowerContent.includes('election') || lowerContent.includes('president')) {
      categories.push('politics');
    }
    if (lowerContent.includes('sports') || lowerContent.includes('football') || lowerContent.includes('basketball')) {
      categories.push('sports');
    }
    if (lowerContent.includes('tech') || lowerContent.includes('ai') || lowerContent.includes('software')) {
      categories.push('technology');
    }
    if (lowerContent.includes('health') || lowerContent.includes('medical') || lowerContent.includes('covid')) {
      categories.push('health');
    }

    return categories.length > 0 ? categories : ['general'];
  }

  private calculateDifficulty(title: string, description?: string): number {
    const content = (title + ' ' + (description || '')).toLowerCase();
    
    // Simple difficulty calculation based on content complexity
    let difficulty = 1;
    
    if (content.includes('breaking') || content.includes('urgent')) {
      difficulty += 1;
    }
    if (content.includes('exclusive') || content.includes('leaked')) {
      difficulty += 1;
    }
    if (content.includes('sources say') || content.includes('according to')) {
      difficulty += 1;
    }
    if (content.includes('unconfirmed') || content.includes('rumors')) {
      difficulty += 1;
    }

    return Math.min(5, Math.max(1, difficulty));
  }
}
