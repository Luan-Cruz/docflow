export type Screen = {
  id: number;
  name: string;
  key: string;
  description: string | null;
};

export type ProfilePermission = {
  screenId: number;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

export type Profile = {
  id: number;
  name: string;
  description: string | null;
  permissions: (ProfilePermission & { screen: Screen })[];
};

export type SaveProfile = {
  name: string;
  description: string;
  permissions: ProfilePermission[];
};