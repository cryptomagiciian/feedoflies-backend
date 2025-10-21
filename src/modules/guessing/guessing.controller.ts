import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GuessingService } from './guessing.service';
import { MakeGuessDto } from './dto/guessing.dto';
import { User } from '@prisma/client';

@ApiTags('guessing')
@Controller('guessing')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class GuessingController {
  constructor(private readonly guessingService: GuessingService) {}

  @Post('guess')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Make a guess on a feed item' })
  @ApiResponse({ status: 200, description: 'Guess processed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid guess data' })
  @ApiResponse({ status: 404, description: 'Feed item not found' })
  async makeGuess(
    @Request() req: { user: User },
    @Body() makeGuessDto: MakeGuessDto,
  ) {
    return this.guessingService.makeGuess(req.user.id, makeGuessDto);
  }

  @Post('validate-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate guess token for an item' })
  @ApiResponse({ status: 200, description: 'Token validated successfully' })
  async validateGuessToken(
    @Request() req: { user: User },
    @Body() body: { feedItemId: string },
  ) {
    return this.guessingService.validateGuessToken(req.user.id, body.feedItemId);
  }
}
