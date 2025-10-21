import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsersService } from './users.service';
import { StatsService } from './stats.service';
import { InventoryService } from './inventory.service';
import { UpdateProfileDto, UpdateStatsDto } from './dto/users.dto';
import { User } from '@prisma/client';

@ApiTags('users')
@Controller('users')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly statsService: StatsService,
    private readonly inventoryService: InventoryService,
  ) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile retrieved successfully' })
  async getProfile(@Request() req: { user: User }) {
    return this.usersService.getProfile(req.user.id);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  async updateProfile(
    @Request() req: { user: User },
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(req.user.id, updateProfileDto);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get user statistics' })
  @ApiResponse({ status: 200, description: 'User stats retrieved successfully' })
  async getStats(@Request() req: { user: User }) {
    return this.statsService.getStats(req.user.id);
  }

  @Put('stats')
  @ApiOperation({ summary: 'Update user statistics' })
  @ApiResponse({ status: 200, description: 'Stats updated successfully' })
  async updateStats(
    @Request() req: { user: User },
    @Body() updateStatsDto: UpdateStatsDto,
  ) {
    return this.statsService.updateStats(req.user.id, updateStatsDto);
  }

  @Get('inventory')
  @ApiOperation({ summary: 'Get user inventory' })
  @ApiResponse({ status: 200, description: 'User inventory retrieved successfully' })
  async getInventory(@Request() req: { user: User }) {
    return this.inventoryService.getInventory(req.user.id);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Get leaderboard' })
  @ApiQuery({ name: 'type', enum: ['xp', 'streak', 'elo'], required: false })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  @ApiResponse({ status: 200, description: 'Leaderboard retrieved successfully' })
  async getLeaderboard(
    @Query('type') type: 'xp' | 'streak' | 'elo' = 'xp',
    @Query('limit') limit: number = 100,
  ) {
    return this.statsService.getLeaderboard(type, limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({ status: 200, description: 'User retrieved successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUser(@Param('id') id: string) {
    return this.usersService.getUser(id);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get user stats by ID' })
  @ApiResponse({ status: 200, description: 'User stats retrieved successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUserStats(@Param('id') id: string) {
    return this.statsService.getStats(id);
  }
}
