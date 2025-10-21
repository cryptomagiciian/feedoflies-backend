import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FeedService } from './feed.service';
import { ModerationService } from './moderation.service';
import { GetFeedDto, SubmitFakeDto, VerifyItemDto } from './dto/feed.dto';
import { User } from '@prisma/client';

@ApiTags('feed')
@Controller('feed')
export class FeedController {
  constructor(
    private readonly feedService: FeedService,
    private readonly moderationService: ModerationService,
  ) {}

  @Get('next')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get next feed items for game' })
  @ApiQuery({ name: 'cursor', required: false, description: 'Pagination cursor' })
  @ApiQuery({ name: 'mode', enum: ['solo', 'battle', 'drop', 'creator'], required: false })
  @ApiQuery({ name: 'categories', required: false, description: 'Comma-separated categories' })
  @ApiQuery({ name: 'difficulty', required: false, description: 'Difficulty level (1-5)' })
  @ApiResponse({ status: 200, description: 'Feed items retrieved successfully' })
  async getNextFeed(
    @Request() req: { user: User },
    @Query() getFeedDto: GetFeedDto,
  ) {
    return this.feedService.getNextFeed(req.user.id, getFeedDto);
  }

  @Post('submit-fake')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit a fake feed item for moderation' })
  @ApiResponse({ status: 201, description: 'Fake item submitted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid submission data' })
  async submitFake(
    @Request() req: { user: User },
    @Body() submitFakeDto: SubmitFakeDto,
  ) {
    return this.feedService.submitFake(req.user.id, submitFakeDto);
  }

  @Get('item/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get specific feed item' })
  @ApiResponse({ status: 200, description: 'Feed item retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Feed item not found' })
  async getFeedItem(
    @Request() req: { user: User },
    @Param('id') id: string,
  ) {
    return this.feedService.getFeedItem(id);
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get pending items for moderation (admin only)' })
  @ApiResponse({ status: 200, description: 'Pending items retrieved successfully' })
  async getPendingItems(
    @Request() req: { user: User },
    @Query('limit') limit: number = 20,
  ) {
    return this.moderationService.getPendingItems(limit);
  }

  @Post('verify/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify a feed item (moderator only)' })
  @ApiResponse({ status: 200, description: 'Item verified successfully' })
  @ApiResponse({ status: 404, description: 'Feed item not found' })
  async verifyItem(
    @Request() req: { user: User },
    @Param('id') id: string,
    @Body() verifyItemDto: VerifyItemDto,
  ) {
    return this.moderationService.verifyItem(id, req.user.id, verifyItemDto);
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get feed statistics' })
  @ApiResponse({ status: 200, description: 'Feed stats retrieved successfully' })
  async getFeedStats() {
    return this.feedService.getFeedStats();
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get available categories' })
  @ApiResponse({ status: 200, description: 'Categories retrieved successfully' })
  async getCategories() {
    return this.feedService.getCategories();
  }
}
