export type Profile = { id: number; name: string };
export type User = {
  id: number;
  name: string;
  email: string | null;
  active: boolean;
  profileId: number | null;
  profile: Profile | null;
  createdAt: string;
  updatedAt: string;
};
export type UserPermissions = {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManageAccess: boolean;
};