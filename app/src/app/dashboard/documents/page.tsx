import { Suspense } from 'react';
import { Alert, Box, CircularProgress } from '@mui/material';
import { requireSession } from '../../../services/session';
import DocumentsTable from '../../../components/documents/DocumentsTable';

async function ProtectedDocuments() {
  const user = await requireSession();
  const permission = user.profile?.permissions.find(
    (item) => item.screen.key === 'documents',
  );

  if (!permission?.canView) {
    return <Alert severity="warning">Você não possui permissão para visualizar documentos.</Alert>;
  }

  return (
    <DocumentsTable
      permissions={{
        canCreate: permission.canCreate,
        canEdit: permission.canEdit,
      }}
    />
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<Box sx={{ p: 4 }}><CircularProgress size={24} /></Box>}>
      <ProtectedDocuments />
    </Suspense>
  );
}