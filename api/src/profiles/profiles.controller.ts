import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ProfilesService } from './profiles.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { SaveProfileDto } from './dto/save-profile.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get()
  @RequirePermission('user_access', 'canEdit')
  findAll() {
    return this.profilesService.findAll();
  }

  @Get('manage')
  @RequirePermission('profiles', 'canView')
  manage() {
    return this.profilesService.manage();
  }

  @Get('screens')
  @RequirePermission('profiles', 'canView')
  screens() {
    return this.profilesService.screens();
  }

  @Post()
  @RequirePermission('profiles', 'canCreate')
  create(@Body() dto: SaveProfileDto) {
    return this.profilesService.create(dto);
  }

  @Patch(':id')
  @RequirePermission('profiles', 'canEdit')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: SaveProfileDto) {
    return this.profilesService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermission('profiles', 'canDelete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.profilesService.remove(id);
  }
}
