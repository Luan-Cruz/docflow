import { Suspense, type ReactNode } from 'react';
import { requireSession } from '../../services/session';
import Link from 'next/link';
import LogoutButton from '../../components/LogoutButton';
import { Box, Typography, Avatar, Divider, List, ListItem, ListItemText } from '@mui/material';

async function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = await requireSession();
  const menu = [
    { label: 'Documentos', key: 'documents' },
    { label: 'Tramitações', key: 'transfers' },
    { label: 'Usuários', key: 'users' },
    { label: 'Setores', key: 'departments' },
    { label: 'Perfis', key: 'profiles' },
  ].filter(item => user.profile?.permissions.some(p => p.screen.key === item.key && p.canView));

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: { xs: 'column', md: 'row' }, bgcolor: '#FFF7ED', color: '#431407' }}>
      <Box component="aside" sx={{ width: { xs: '100%', md: 256 }, flexShrink: 0, bgcolor: '#431407', color: '#fff', p: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 4 }}>Doc<Box component="span" sx={{ color: '#FB923C' }}>Flow</Box></Typography>
        <Typography variant="caption" sx={{ color: '#FED7AA', letterSpacing: 1 }}>MENU PRINCIPAL</Typography>
        <List component="nav" sx={{ mt: 1 }}>
          <ListItem disablePadding sx={{ mb: 1 }}>
            <Link href="/dashboard" style={{ display: 'block', width: '100%', padding: '12px 16px', borderRadius: 12, background: '#EA580C', color: '#fff', fontWeight: 600 }}>Início</Link>
          </ListItem>
          {menu.map(item => (
            <ListItem key={item.key} sx={{ borderRadius: 2, opacity: 0.8 }}>
              {['users', 'profiles'].includes(item.key) ? <Link href={`/dashboard/${item.key}`} style={{ display: 'block', width: '100%', padding: '8px 0' }}>{item.label}</Link> : <ListItemText primary={item.label} secondary="Em breve" slotProps={{ secondary: { sx: { color: '#FED7AA' } } }} />}
            </ListItem>
          ))}
        </List>
        <LogoutButton />
      </Box>
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: { xs: 2, md: 4 } }}>
        <Box component="header" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, pb: 2 }}>
          <Typography sx={{ fontWeight: 600 }}>DocFlow</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar sx={{ bgcolor: '#EA580C', color: '#fff' }}>{user.name.charAt(0).toUpperCase()}</Avatar>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>{user.name}</Typography>
              <Typography variant="caption">{user.profile?.name ?? 'Sem perfil'}</Typography>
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
  return (
    <Suspense fallback={<Box sx={{ p: 4 }}>Validando sessão...</Box>}>
      <ProtectedLayout>{children}</ProtectedLayout>
    </Suspense>
  );
}