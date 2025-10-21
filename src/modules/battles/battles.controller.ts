import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BattlesService } from './battles.service';
import { CreateBattleDto, JoinBattleDto, BattleGuessDto } from './dto/battles.dto';
import { User } from '@prisma/client';

@ApiTags('battles')
@Controller('battles')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BattlesController {
  constructor(private readonly battlesService: BattlesService) {}

  @Post('create')
  @ApiOperation({ summary: 'Create a new battle' })
  @ApiResponse({ status: 201, description: 'Battle created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid battle data' })
  async createBattle(
    @Request() req: { user: User },
    @Body() createBattleDto: CreateBattleDto,
  ) {
    return this.battlesService.createBattle(req.user.id, createBattleDto);
  }

  @Post(':id/join')
  @ApiOperation({ summary: 'Join an existing battle' })
  @ApiResponse({ status: 200, description: 'Joined battle successfully' })
  @ApiResponse({ status: 404, description: 'Battle not found' })
  @ApiResponse({ status: 400, description: 'Cannot join battle' })
  async joinBattle(
    @Request() req: { user: User },
    @Param('id') battleId: string,
    @Body() joinBattleDto: JoinBattleDto,
  ) {
    return this.battlesService.joinBattle(battleId, req.user.id, joinBattleDto);
  }

  @Post(':id/start')
  @ApiOperation({ summary: 'Start a battle' })
  @ApiResponse({ status: 200, description: 'Battle started successfully' })
  @ApiResponse({ status: 404, description: 'Battle not found' })
  @ApiResponse({ status: 403, description: 'Not authorized to start battle' })
  async startBattle(
    @Request() req: { user: User },
    @Param('id') battleId: string,
  ) {
    return this.battlesService.startBattle(battleId, req.user.id);
  }

  @Post(':id/guess')
  @ApiOperation({ summary: 'Make a guess in a battle' })
  @ApiResponse({ status: 200, description: 'Guess processed successfully' })
  @ApiResponse({ status: 404, description: 'Battle not found' })
  @ApiResponse({ status: 400, description: 'Invalid guess data' })
  async makeBattleGuess(
    @Request() req: { user: User },
    @Param('id') battleId: string,
    @Body() battleGuessDto: BattleGuessDto,
  ) {
    return this.battlesService.makeBattleGuess(battleId, req.user.id, battleGuessDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get battle details' })
  @ApiResponse({ status: 200, description: 'Battle details retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Battle not found' })
  async getBattle(
    @Request() req: { user: User },
    @Param('id') battleId: string,
  ) {
    return this.battlesService.getBattle(battleId, req.user.id);
  }

  @Get(':id/state')
  @ApiOperation({ summary: 'Get current battle state' })
  @ApiResponse({ status: 200, description: 'Battle state retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Battle not found' })
  async getBattleState(
    @Request() req: { user: User },
    @Param('id') battleId: string,
  ) {
    return this.battlesService.getBattleState(battleId, req.user.id);
  }

  @Get('active')
  @ApiOperation({ summary: 'Get active battles' })
  @ApiQuery({ name: 'limit', required: false, description: 'Number of battles to return' })
  @ApiResponse({ status: 200, description: 'Active battles retrieved successfully' })
  async getActiveBattles(
    @Query('limit') limit: number = 20,
  ) {
    return this.battlesService.getActiveBattles(limit);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get battle history for current user' })
  @ApiQuery({ name: 'limit', required: false, description: 'Number of battles to return' })
  @ApiResponse({ status: 200, description: 'Battle history retrieved successfully' })
  async getBattleHistory(
    @Request() req: { user: User },
    @Query('limit') limit: number = 20,
  ) {
    return this.battlesService.getBattleHistory(req.user.id, limit);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel a battle' })
  @ApiResponse({ status: 200, description: 'Battle cancelled successfully' })
  @ApiResponse({ status: 404, description: 'Battle not found' })
  @ApiResponse({ status: 403, description: 'Not authorized to cancel battle' })
  async cancelBattle(
    @Request() req: { user: User },
    @Param('id') battleId: string,
  ) {
    return this.battlesService.cancelBattle(battleId, req.user.id);
  }
}
