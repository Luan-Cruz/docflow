import { SetMetadata } from '@nestjs/common';

export type PermissionAction =
  'canView' | 'canCreate' | 'canEdit' | 'canDelete';

export const PERMISSION_KEY = 'permission';

export const RequirePermission = (screen: string, action: PermissionAction) =>
  SetMetadata(PERMISSION_KEY, { screen, action });
