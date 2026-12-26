import { Suspense } from 'react';
import { Box } from '@mui/material';
import { requireSession } from '../../services/session';
import DashboardOverview from '../../components/dashboard/DashboardOverview';

async function ProtectedDashboard() {
  const user = await requireSession();
  const keys = user.profile?.permissions.filter(p => p.canView).map(p => p.screen.key) ?? [];
  return <DashboardOverview name={user.name} allowed={keys} />;
}

export default function DashboardPage() {
  return <Suspense fallback={<Box sx={{ p: 4 }}>Carregando painel...</Box>}><ProtectedDashboard /></Suspense>;
}