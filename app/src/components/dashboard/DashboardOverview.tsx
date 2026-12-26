'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import {
  Alert, Box, Button, Card, Chip, Divider, LinearProgress,
  Stack, Typography,
} from '@mui/material';
import type { DocumentRecord, DocumentStatus } from '../../types/document';

const statusInfo: Record<DocumentStatus, { label: string; color: 'default' | 'warning' | 'success' }> = {
  DRAFT: { label: 'Rascunho', color: 'default' },
  PENDING_RECEIPT: { label: 'Aguardando recebimento', color: 'warning' },
  RECEIVED: { label: 'Recebido', color: 'success' },
};

const shortcuts = [
  { key: 'documents', label: 'Documentos', detail: 'Consulte arquivos e acompanhe as tramitações.' },
  { key: 'users', label: 'Usuários', detail: 'Consulte os usuários cadastrados.' },
  { key: 'sectors', label: 'Setores', detail: 'Consulte os setores da organização.' },
  { key: 'profiles', label: 'Perfis', detail: 'Consulte os perfis e permissões.' },
];

export default function DashboardOverview({ name, allowed }: { name: string; allowed: string[] }) {
  const router = useRouter();
  const canViewDocuments = allowed.includes('documents');
  const [documents, setDocuments] = useState<DocumentRecord[] | null>(null);
  const [loading, setLoading] = useState(canViewDocuments);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!canViewDocuments) return;
    const controller = new AbortController();
    axios.get<DocumentRecord[]>('/api/documents', { signal: controller.signal, timeout: 35000 })
      .then(({ data }) => {
        if (!controller.signal.aborted) setDocuments(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || axios.isCancel(err)) return;
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          router.replace('/login');
          return;
        }
        setDocuments(null);
        setError('Não foi possível carregar os documentos. Tente atualizar.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [canViewDocuments, revision, router]);

  function refresh() {
    setError('');
    setLoading(true);
    setRevision(value => value + 1);
  }

  const recent = [...(documents ?? [])]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 5);
  const counts = [
    { label: 'Total de documentos', count: documents?.length, color: '#431407' },
    { label: 'Rascunhos', count: documents?.filter(d => d.status === 'DRAFT').length, color: '#64748B' },
    { label: 'Aguardando recebimento', count: documents?.filter(d => d.status === 'PENDING_RECEIPT').length, color: '#C2410C' },
    { label: 'Recebidos', count: documents?.filter(d => d.status === 'RECEIVED').length, color: '#166534' },
  ];
  const available = shortcuts.filter(item => allowed.includes(item.key));

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: -0.7 }}>
            Olá, {name.trim().split(/\s+/)[0] || 'usuário'}!
          </Typography>
          <Typography color="text.secondary">Acompanhe os documentos e acesse os módulos disponíveis.</Typography>
        </Box>
        {canViewDocuments && <Button variant="outlined" disabled={loading} onClick={refresh}>Atualizar painel</Button>}
      </Box>

      {canViewDocuments && (
        <>
          {error && <Alert severity="error">{error}</Alert>}
          {loading && <LinearProgress />}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
            {counts.map(item => (
              <Card variant="outlined" key={item.label} sx={{ p: 2.5, borderColor: '#FED7AA', borderTop: '3px solid ' + item.color }}>
                <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                <Typography variant="h3" sx={{ mt: 1, fontWeight: 800, color: item.color }}>
                  {loading || documents === null ? '—' : item.count}
                </Typography>
              </Card>
            ))}
          </Box>
          <Card variant="outlined" sx={{ borderColor: '#FED7AA', p: { xs: 2, md: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>Documentos recentes</Typography>
                <Typography variant="body2" color="text.secondary">Últimas atualizações nos seus setores.</Typography>
              </Box>
              <Button component={Link} href="/dashboard/documents" variant="contained">Ver documentos</Button>
            </Box>
            {!loading && documents !== null && recent.length === 0 && <Typography sx={{ py: 3 }} color="text.secondary">Nenhum documento disponível para seus setores.</Typography>}
            {!loading && recent.length > 0 && (
              <Stack divider={<Divider />}>
                {recent.map(doc => (
                  <Box key={doc.id} sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: 2, py: 1.75, flexWrap: 'wrap' }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{doc.title}</Typography>
                      <Typography variant="body2" color="text.secondary">#{doc.id} · {doc.currentSector.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{new Date(doc.updatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Typography>
                    </Box>
                    <Chip label={statusInfo[doc.status].label} size="small" color={statusInfo[doc.status].color} />
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </>
      )}

      <Box>
        <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>Acesso rápido</Typography>
        {available.length === 0 ? (
          <Alert severity="info">Nenhum módulo está disponível para o seu perfil. Consulte o administrador.</Alert>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
            {available.map(item => (
              <Card key={item.key} variant="outlined" sx={{ borderColor: '#FED7AA', p: 2.5, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
                <Typography sx={{ fontWeight: 700 }}>{item.label}</Typography>
                <Typography variant="body2" color="text.secondary">{item.detail}</Typography>
                <Button component={Link} href={'/dashboard/' + item.key} sx={{ mt: 'auto' }}>Acessar {item.label.toLowerCase()}</Button>
              </Card>
            ))}
          </Box>
        )}
      </Box>
    </Stack>
  );
}