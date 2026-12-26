import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { SectorsController } from './sectors.controller';
import { SectorsService } from './sectors.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [SectorsController],
  providers: [SectorsService],
})
export class SectorsModule {}
