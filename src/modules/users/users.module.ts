import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { StatsService } from './stats.service';
import { InventoryService } from './inventory.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, StatsService, InventoryService],
  exports: [UsersService, StatsService, InventoryService],
})
export class UsersModule {}
