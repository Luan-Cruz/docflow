export type DocumentStatus = 'DRAFT' | 'PENDING_RECEIPT' | 'RECEIVED';

export type DocumentAction = 'send' | 'receive' | 'forward' | 'return';

export type DocumentSector = {
  id: number;
  name: string;
  active: boolean;
};

export type DocumentUser = {
  id: number;
  name: string;
};

export type DocumentRecord = {
  id: number;
  title: string;
  description: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  version: number;
  createdById: number;
  originSectorId: number;
  currentSectorId: number;
  createdAt: string;
  updatedAt: string;
  createdBy: DocumentUser;
  originSector: DocumentSector;
  currentSector: DocumentSector;
};

export type DocumentMovement = {
  id: number;
  documentId: number;
  type: 'CREATED' | 'SENT' | 'RECEIVED' | 'FORWARDED' | 'RETURNED';
  notes: string | null;
  createdAt: string;
  actor: DocumentUser;
  fromSector: DocumentSector | null;
  toSector: DocumentSector;
};

export type DocumentSectorOptions = {
  mySectors: DocumentSector[];
  destinationSectors: DocumentSector[];
};

export type DocumentPermissions = {
  canCreate: boolean;
  canEdit: boolean;
};