import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PERMISSION_KEY,
  PermissionAction,
} from '../decorators/require-permission.decorator';

interface AuthenticatedRequest extends Request {
  user?: {
    sub: number;
    email: string;
  };
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.getAllAndOverride<{
      screen: string;
      action: PermissionAction;
    }>(PERMISSION_KEY, [context.getHandler(), context.getClass()]);

    if (!permission) {
      throw new ForbiddenException('Permissão não configurada');
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const userId = request.user?.sub;

    if (typeof userId !== 'number' || !Number.isInteger(userId)) {
      throw new UnauthorizedException('Usuário não autenticado');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: {
          include: {
            permissions: {
              include: {
                screen: true,
              },
            },
          },
        },
      },
    });

    if (!user || !user.active) {
      throw new UnauthorizedException('Usuário inválido ou inativo');
    }

    if (!user.profile) {
      throw new ForbiddenException('Usuário sem perfil de acesso');
    }

    const screenPermission = user.profile.permissions.find(
      (item) => item.screen.key === permission.screen,
    );

    if (!screenPermission || !screenPermission[permission.action]) {
      throw new ForbiddenException('Você não possui esta permissão');
    }

    return true;
  }
}
