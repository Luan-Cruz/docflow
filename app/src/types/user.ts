export type Profile = { id: number; name: string };
export type UserSector = { sectorId: number; sector: { id: number; name: string; active: boolean } };
export type User = {
  id: number;
  name: string;
  email: string | null;
  active: boolean;
  profileId: number | null;
  profile: Profile | null;
  sectors: UserSector[];
  createdAt: string;
  updatedAt: string;
};
export type UserPermissions = {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManageAccess: boolean;
  canManageSectors: boolean;
};