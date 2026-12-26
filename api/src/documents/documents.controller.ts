import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { uploadLimitMb } from '../storage/upload-limit';
import { CreateDocumentDto } from './dto/create-document.dto';
import { MoveDocumentDto } from './dto/move-document.dto';
import { ReceiveDocumentDto } from './dto/receive-document.dto';
import { DocumentsService } from './documents.service';

type AuthenticatedRequest = Request & { user: { sub: number } };

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get()
  @RequirePermission('documents', 'canView')
  @Header('Cache-Control', 'no-store')
  findAll(@Req() request: AuthenticatedRequest) {
    return this.documentsService.findAll(request.user.sub);
  }

  @Get('sectors')
  @RequirePermission('documents', 'canView')
  @Header('Cache-Control', 'no-store')
  sectors(@Req() request: AuthenticatedRequest) {
    return this.documentsService.sectors(request.user.sub);
  }

  @Get(':id')
  @RequirePermission('documents', 'canView')
  @Header('Cache-Control', 'no-store')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.findOne(id, request.user.sub);
  }

  @Get(':id/history')
  @RequirePermission('documents', 'canView')
  @Header('Cache-Control', 'no-store')
  history(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.history(id, request.user.sub);
  }

  @Get(':id/download')
  @RequirePermission('documents', 'canView')
  @Header('Cache-Control', 'no-store')
  download(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.download(id, request.user.sub);
  }

  @Post()
  @RequirePermission('documents', 'canCreate')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: uploadLimitMb() * 1024 * 1024,
        files: 1,
        fields: 3,
      },
    }),
  )
  create(
    @Body() dto: CreateDocumentDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.create(dto, file, request.user.sub);
  }

  @Post(':id/send')
  @RequirePermission('documents', 'canEdit')
  @HttpCode(HttpStatus.OK)
  send(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MoveDocumentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.send(id, dto, request.user.sub);
  }

  @Post(':id/receive')
  @RequirePermission('documents', 'canEdit')
  @HttpCode(HttpStatus.OK)
  receive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReceiveDocumentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.receive(id, dto, request.user.sub);
  }

  @Post(':id/forward')
  @RequirePermission('documents', 'canEdit')
  @HttpCode(HttpStatus.OK)
  forward(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MoveDocumentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.forward(id, dto, request.user.sub);
  }

  @Post(':id/return')
  @RequirePermission('documents', 'canEdit')
  @HttpCode(HttpStatus.OK)
  returnDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReceiveDocumentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documentsService.returnDocument(id, dto, request.user.sub);
  }
}
