import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RewardsService } from './rewards.service';
import { LootBoxService } from './loot-box.service';
import { OpenLootBoxDto, ClaimRewardDto } from './dto/rewards.dto';
import { User } from '@prisma/client';

@ApiTags('rewards')
@Controller('rewards')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class RewardsController {
  constructor(
    private readonly rewardsService: RewardsService,
    private readonly lootBoxService: LootBoxService,
  ) {}

  @Post('loot-box/open')
  @ApiOperation({ summary: 'Open a loot box' })
  @ApiResponse({ status: 200, description: 'Loot box opened successfully' })
  @ApiResponse({ status: 400, description: 'No loot boxes available' })
  async openLootBox(
    @Request() req: { user: User },
    @Body() openLootBoxDto: OpenLootBoxDto,
  ) {
    return this.lootBoxService.openLootBox(req.user.id, openLootBoxDto);
  }

  @Get('loot-boxes')
  @ApiOperation({ summary: 'Get available loot boxes' })
  @ApiResponse({ status: 200, description: 'Loot boxes retrieved successfully' })
  async getLootBoxes() {
    return this.lootBoxService.getAvailableLootBoxes();
  }

  @Get('loot-boxes/my')
  @ApiOperation({ summary: 'Get user loot boxes' })
  @ApiResponse({ status: 200, description: 'User loot boxes retrieved successfully' })
  async getUserLootBoxes(@Request() req: { user: User }) {
    return this.lootBoxService.getUserLootBoxes(req.user.id);
  }

  @Post('claim')
  @ApiOperation({ summary: 'Claim a reward' })
  @ApiResponse({ status: 200, description: 'Reward claimed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid reward or already claimed' })
  async claimReward(
    @Request() req: { user: User },
    @Body() claimRewardDto: ClaimRewardDto,
  ) {
    return this.rewardsService.claimReward(req.user.id, claimRewardDto);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get reward history' })
  @ApiResponse({ status: 200, description: 'Reward history retrieved successfully' })
  async getRewardHistory(@Request() req: { user: User }) {
    return this.rewardsService.getRewardHistory(req.user.id);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Get rewards leaderboard' })
  @ApiResponse({ status: 200, description: 'Leaderboard retrieved successfully' })
  async getRewardsLeaderboard() {
    return this.rewardsService.getRewardsLeaderboard();
  }

  @Post('daily-checkin')
  @ApiOperation({ summary: 'Daily check-in reward' })
  @ApiResponse({ status: 200, description: 'Daily check-in completed successfully' })
  @ApiResponse({ status: 400, description: 'Already checked in today' })
  async dailyCheckIn(@Request() req: { user: User }) {
    return this.rewardsService.dailyCheckIn(req.user.id);
  }

  @Get('achievements')
  @ApiOperation({ summary: 'Get user achievements' })
  @ApiResponse({ status: 200, description: 'Achievements retrieved successfully' })
  async getAchievements(@Request() req: { user: User }) {
    return this.rewardsService.getUserAchievements(req.user.id);
  }

  @Post('achievements/:id/claim')
  @ApiOperation({ summary: 'Claim an achievement reward' })
  @ApiResponse({ status: 200, description: 'Achievement claimed successfully' })
  @ApiResponse({ status: 404, description: 'Achievement not found' })
  @ApiResponse({ status: 400, description: 'Achievement not completed or already claimed' })
  async claimAchievement(
    @Request() req: { user: User },
    @Param('id') achievementId: string,
  ) {
    return this.rewardsService.claimAchievement(req.user.id, achievementId);
  }
}
