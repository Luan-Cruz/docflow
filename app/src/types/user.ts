export type User = {
  id: number;
  name: string;
  email: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type UserPermissions = {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};