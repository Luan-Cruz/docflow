import { Suspense, type ReactNode } from 'react';
import { requireSession } from '../../services/session';
import { Box, Typography, Avatar, Divider } from '@mui/material';
import DashboardSidebar from '../../components/dashboard/DashboardSidebar';

async function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = await requireSession();
  const menu = [
    { label: 'Documentos', key: 'documents' },
    { label: 'Usuários', key: 'users' },
    { label: 'Setores', key: 'sectors' },
    { label: 'Perfis', key: 'profiles' },
  ].filter(item => user.profile?.permissions.some(p => p.screen.key === item.key && p.canView));
  return (
    <Box sx={{
      minHeight: '100dvh', display: 'flex', alignItems: 'stretch',
      flexDirection: { xs: 'column', md: 'row' }, bgcolor: '#FFF7ED', color: '#431407',
    }}>
      <DashboardSidebar menu={menu} />
      <Box component="main" sx={{
        flex: 1, minWidth: 0, px: { xs: 2, md: 4 }, py: { xs: 2, md: 3 },
        '& .MuiButton-contained.MuiButton-colorPrimary, & .MuiButton-containedPrimary': {
          bgcolor: '#C2410C', color: '#fff',
          '&:hover': { bgcolor: '#9A3412' },
          '&.Mui-disabled': { bgcolor: 'rgba(0,0,0,0.12)', color: 'rgba(0,0,0,0.26)' },
        },
      }}>
        <Box component="header" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, pb: 2 }}>
          <Typography sx={{ fontWeight: 700 }}>Área de trabalho</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar sx={{ bgcolor: '#C2410C', color: '#fff' }}>{user.name.charAt(0).toUpperCase()}</Avatar>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>{user.name}</Typography>
              <Typography variant="caption" color="text.secondary">{user.profile?.name ?? 'Sem perfil'}</Typography>
            </Box>
          </Box>
        </Box>
        <Divider sx={{ mb: 4, borderColor: '#FED7AA' }} />
        {children}
      </Box>
    </Box>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Box sx={{ p: 4 }}>Validando sessão...</Box>}><ProtectedLayout>{children}</ProtectedLayout></Suspense>;
}