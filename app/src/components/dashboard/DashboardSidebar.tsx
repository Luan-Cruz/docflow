'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Box, Typography } from '@mui/material';
import LogoutButton from '../LogoutButton';

export type DashboardMenuItem = { label: string; key: string };

export default function DashboardSidebar({ menu }: { menu: DashboardMenuItem[] }) {
  const pathname = usePathname();
  const links = [{ label: 'Início', key: '' }, ...menu];
  return (
    <Box component="aside" sx={{
      width: { xs: '100%', md: 248 }, flexShrink: 0,
      position: { md: 'sticky' }, top: 0, height: { md: '100dvh' },
      boxSizing: 'border-box', overflowY: { md: 'auto' },
      bgcolor: '#431407', color: '#fff', p: { xs: 2, md: 3 },
      display: 'flex', flexDirection: 'column', gap: 3,
    }}>
      <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: -1 }}>
        Doc<Box component="span" sx={{ color: '#FB923C' }}>Flow</Box>
      </Typography>
      <Box component="nav" aria-label="Menu principal" sx={{
        display: 'flex', gap: 0.75, flexDirection: { xs: 'row', md: 'column' },
        flexWrap: 'wrap',
      }}>
        {links.map(({ key, label }) => {
          const href = key ? '/dashboard/' + key : '/dashboard';
          const active = pathname === href || (key !== '' && pathname.startsWith(href + '/'));
          return (
            <Box key={href} component={Link} href={href}
              aria-current={active ? 'page' : undefined}
              sx={{
                display: 'block', px: 2, py: 1.5, borderRadius: 2,
                textDecoration: 'none', color: '#fff',
                bgcolor: active ? '#C2410C' : 'transparent',
                fontWeight: active ? 700 : 500,
                '&:hover': { bgcolor: active ? '#C2410C' : 'rgba(255,255,255,0.12)' },
                '&:focus-visible': { outline: '2px solid #FDBA74', outlineOffset: 2 },
              }}>
              {label}
            </Box>
          );
        })}
      </Box>
      <Box sx={{ mt: { md: 'auto' } }}><LogoutButton /></Box>
    </Box>
  );
}