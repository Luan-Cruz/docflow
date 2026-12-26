import { Suspense } from 'react';
import { requireSession } from '../../../services/session';
import SectorsTable from '../../../components/sectors/SectorsTable';
async function ProtectedSectors() {
  const user = await requireSession();
  const permission = user.profile?.permissions.find(p => p.screen.key === 'sectors');
  if (!permission?.canView) return <p>Você não possui permissão para visualizar setores.</p>;
  return <SectorsTable permissions={{ canView: permission.canView, canCreate: permission.canCreate, canEdit: permission.canEdit, canDelete: permission.canDelete }} />;
}
export default function SectorsPage() {
  return <Suspense fallback={<p>Validando acesso...</p>}><ProtectedSectors /></Suspense>;
}