import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ProfilesModule } from './profiles/profiles.module';
import { SectorsModule } from './sectors/sectors.module';
import { StorageModule } from './storage/storage.module';
import { DocumentsModule } from './documents/documents.module';

@Module({
  imports: [UsersModule, PrismaModule, AuthModule, ProfilesModule, SectorsModule, StorageModule, DocumentsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
