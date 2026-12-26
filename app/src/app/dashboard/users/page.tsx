import { Suspense } from 'react';
import { requireSession } from '../../../services/session';
import UsersTable from '../../../components/users/UsersTable';

async function ProtectedUsers() {
  const user = await requireSession();
  const permission = user.profile?.permissions.find(p => p.screen.key === 'users');
  const access = user.profile?.permissions.find(p => p.screen.key === 'user_access');
  if (!permission?.canView) return <p>Você não possui permissão para visualizar usuários.</p>;
  return <UsersTable currentUserId={user.id} permissions={{
    canView: permission.canView, canCreate: permission.canCreate,
    canEdit: permission.canEdit, canDelete: permission.canDelete,
    canManageAccess: access?.canEdit === true,
  }} />;
}
export default function UsersPage() {
  return <Suspense fallback={<p>Validando acesso...</p>}><ProtectedUsers /></Suspense>;
}