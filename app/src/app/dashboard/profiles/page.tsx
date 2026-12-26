import { Suspense } from 'react';
import { requireSession } from '../../../services/session';
import ProfilesTable from '../../../components/profiles/ProfilesTable';

async function ProtectedProfiles() {
  const user = await requireSession();
  const permission = user.profile?.permissions.find(p => p.screen.key === 'profiles');
  if (!permission?.canView) return <p>Você não possui permissão para visualizar perfis.</p>;
  const admin = user.profile?.name === 'Administrador';
  return <ProfilesTable canCreate={admin && permission.canCreate} canEdit={admin && permission.canEdit} canDelete={admin && permission.canDelete} />;
}

export default function ProfilesPage() {
  return <Suspense fallback={<p>Validando acesso...</p>}><ProtectedProfiles /></Suspense>;
}