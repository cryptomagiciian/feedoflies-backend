import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminService } from './admin.service';
import { User } from '@prisma/client';

@ApiTags('admin')
@Controller('admin')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get admin dashboard data' })
  @ApiResponse({ status: 200, description: 'Dashboard data retrieved successfully' })
  async getDashboard() {
    return this.adminService.getDashboard();
  }

  @Get('users')
  @ApiOperation({ summary: 'Get all users (admin only)' })
  @ApiQuery({ name: 'limit', required: false, description: 'Number of users to return' })
  @ApiQuery({ name: 'offset', required: false, description: 'Number of users to skip' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
  async getUsers(
    @Query('limit') limit: number = 50,
    @Query('offset') offset: number = 0,
  ) {
    return this.adminService.getUsers(limit, offset);
  }

  @Get('feed-items')
  @ApiOperation({ summary: 'Get all feed items (admin only)' })
  @ApiQuery({ name: 'limit', required: false, description: 'Number of items to return' })
  @ApiQuery({ name: 'offset', required: false, description: 'Number of items to skip' })
  @ApiResponse({ status: 200, description: 'Feed items retrieved successfully' })
  async getFeedItems(
    @Query('limit') limit: number = 50,
    @Query('offset') offset: number = 0,
  ) {
    return this.adminService.getFeedItems(limit, offset);
  }

  @Get('battles')
  @ApiOperation({ summary: 'Get all battles (admin only)' })
  @ApiQuery({ name: 'limit', required: false, description: 'Number of battles to return' })
  @ApiQuery({ name: 'offset', required: false, description: 'Number of battles to skip' })
  @ApiResponse({ status: 200, description: 'Battles retrieved successfully' })
  async getBattles(
    @Query('limit') limit: number = 50,
    @Query('offset') offset: number = 0,
  ) {
    return this.adminService.getBattles(limit, offset);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get analytics data' })
  @ApiResponse({ status: 200, description: 'Analytics data retrieved successfully' })
  async getAnalytics() {
    return this.adminService.getAnalytics();
  }

  @Post('feature-flags')
  @ApiOperation({ summary: 'Update feature flags' })
  @ApiResponse({ status: 200, description: 'Feature flags updated successfully' })
  async updateFeatureFlags(
    @Body() body: { flags: Record<string, boolean> },
  ) {
    return this.adminService.updateFeatureFlags(body.flags);
  }

  @Get('feature-flags')
  @ApiOperation({ summary: 'Get feature flags' })
  @ApiResponse({ status: 200, description: 'Feature flags retrieved successfully' })
  async getFeatureFlags() {
    return this.adminService.getFeatureFlags();
  }

  @Post('impersonate')
  @ApiOperation({ summary: 'Impersonate a user (admin only)' })
  @ApiResponse({ status: 200, description: 'Impersonation started successfully' })
  async impersonateUser(
    @Request() req: { user: User },
    @Body() body: { userId: string },
  ) {
    return this.adminService.impersonateUser(req.user.id, body.userId);
  }

  @Post('stop-impersonation')
  @ApiOperation({ summary: 'Stop impersonating a user' })
  @ApiResponse({ status: 200, description: 'Impersonation stopped successfully' })
  async stopImpersonation(
    @Request() req: { user: User },
  ) {
    return this.adminService.stopImpersonation(req.user.id);
  }
}
