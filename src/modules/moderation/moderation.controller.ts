import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ModerationService } from './moderation.service';
import { VerifyItemDto } from '../feed/dto/feed.dto';
import { User } from '@prisma/client';

@ApiTags('moderation')
@Controller('moderation')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get('pending')
  @ApiOperation({ summary: 'Get pending items for moderation' })
  @ApiQuery({ name: 'limit', required: false, description: 'Number of items to return' })
  @ApiResponse({ status: 200, description: 'Pending items retrieved successfully' })
  async getPendingItems(
    @Query('limit') limit: number = 20,
  ) {
    return this.moderationService.getPendingItems(limit);
  }

  @Post('verify/:id')
  @ApiOperation({ summary: 'Verify a feed item' })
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
  @ApiOperation({ summary: 'Get moderation statistics' })
  @ApiResponse({ status: 200, description: 'Moderation stats retrieved successfully' })
  async getModerationStats() {
    return this.moderationService.getModerationStats();
  }

  @Get('queue')
  @ApiOperation({ summary: 'Get moderation queue' })
  @ApiResponse({ status: 200, description: 'Moderation queue retrieved successfully' })
  async getModerationQueue() {
    return this.moderationService.getModerationQueue();
  }

  @Post('bulk-verify')
  @ApiOperation({ summary: 'Bulk verify multiple items' })
  @ApiResponse({ status: 200, description: 'Items verified successfully' })
  async bulkVerifyItems(
    @Request() req: { user: User },
    @Body() body: { itemIds: string[]; truth: 'REAL' | 'FAKE' },
  ) {
    return this.moderationService.bulkVerifyItems(body.itemIds, body.truth, req.user.id);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get verification history' })
  @ApiQuery({ name: 'moderatorId', required: false, description: 'Filter by moderator ID' })
  @ApiQuery({ name: 'limit', required: false, description: 'Number of items to return' })
  @ApiResponse({ status: 200, description: 'Verification history retrieved successfully' })
  async getVerificationHistory(
    @Query('moderatorId') moderatorId?: string,
    @Query('limit') limit: number = 50,
  ) {
    return this.moderationService.getVerificationHistory(moderatorId, limit);
  }

  @Post('flag/:id')
  @ApiOperation({ summary: 'Flag an item for review' })
  @ApiResponse({ status: 200, description: 'Item flagged successfully' })
  @ApiResponse({ status: 404, description: 'Feed item not found' })
  async flagItem(
    @Request() req: { user: User },
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.moderationService.flagItemForReview(id, body.reason, req.user.id);
  }

  @Get('flagged')
  @ApiOperation({ summary: 'Get flagged items' })
  @ApiResponse({ status: 200, description: 'Flagged items retrieved successfully' })
  async getFlaggedItems() {
    return this.moderationService.getFlaggedItems();
  }
}
