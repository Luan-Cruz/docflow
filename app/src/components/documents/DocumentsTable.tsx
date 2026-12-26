'use client';

import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import type {
  DocumentAction,
  DocumentMovement,
  DocumentPermissions,
  DocumentRecord,
  DocumentSectorOptions,
  DocumentStatus,
} from '../../types/document';

type Mode = 'create' | 'history' | DocumentAction;

const maxUploadMb = process.env.NEXT_PUBLIC_MAX_UPLOAD_MB === '4' ? 4 : 10;

const statuses: Record<DocumentStatus, { label: string; color: 'default' | 'warning' | 'success' }> = {
  DRAFT: { label: 'Rascunho', color: 'default' },
  PENDING_RECEIPT: { label: 'Aguardando recebimento', color: 'warning' },
  RECEIVED: { label: 'Recebido', color: 'success' },
};

const actionLabels: Record<DocumentAction, string> = {
  send: 'Enviar',
  receive: 'Receber',
  forward: 'Encaminhar',
  return: 'Devolver',
};

const movementLabels: Record<DocumentMovement['type'], string> = {
  CREATED: 'Documento cadastrado',
  SENT: 'Documento enviado',
  RECEIVED: 'Recebimento confirmado',
  FORWARDED: 'Documento encaminhado',
  RETURNED: 'Documento devolvido',
};

function formatDate(value: string) {
  return new Date(value).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function errorText(error: unknown) {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) {
      return message.filter((item): item is string => typeof item === 'string').join(' ');
    }
  }
  return 'Não foi possível concluir a operação.';
}

async function loadDocuments(signal?: AbortSignal) {
  const [documents, sectors] = await Promise.all([
    axios.get<DocumentRecord[]>('/api/documents', { signal, timeout: 35000 }),
    axios.get<DocumentSectorOptions>('/api/documents/sectors', { signal, timeout: 35000 }),
  ]);
  return { documents: documents.data, sectors: sectors.data };
}

export default function DocumentsTable({ permissions }: { permissions: DocumentPermissions }) {
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [sectors, setSectors] = useState<DocumentSectorOptions>({ mySectors: [], destinationSectors: [] });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<DocumentStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [mode, setMode] = useState<Mode | null>(null);
  const [selected, setSelected] = useState<DocumentRecord | null>(null);
  const [history, setHistory] = useState<DocumentMovement[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [originSectorId, setOriginSectorId] = useState('');
  const [toSectorId, setToSectorId] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadDocuments(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setDocuments(data.documents);
        setSectors(data.sectors);
      })
      .catch((err: unknown) => {
        if (axios.isCancel(err) || controller.signal.aborted) return;
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          router.replace('/login');
        } else {
          setError(errorText(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [router]);

  function handleError(err: unknown) {
    if (axios.isAxiosError(err) && err.response?.status === 401) {
      router.replace('/login');
      return;
    }
    setError(errorText(err));
  }

  async function refresh() {
    const data = await loadDocuments();
    setDocuments(data.documents);
    setSectors(data.sectors);
  }

  async function reload() {
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await refresh();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  function open(next: Mode, document: DocumentRecord | null = null) {
    setSelected(document);
    setTitle('');
    setDescription('');
    setOriginSectorId(String(sectors.mySectors[0]?.id ?? ''));
    setToSectorId('');
    setNotes('');
    setFile(null);
    setHistory([]);
    setError('');
    setSuccess('');
    setMode(next);
  }

  function close() {
    if (busy) return;
    setMode(null);
    setSelected(null);
    setFile(null);
    setError('');
  }

  async function openHistory(document: DocumentRecord) {
    if (busy) return;
    open('history', document);
    setBusy(true);
    try {
      const { data } = await axios.get<DocumentMovement[]>(
        `/api/documents/${document.id}/history`,
        { timeout: 35000 },
      );
      setHistory(data);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  async function download(document: DocumentRecord) {
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await axios.get<{ url: string; fileName: string }>(
        `/api/documents/${document.id}/download`,
        { timeout: 35000 },
      );
      const url = new URL(data.url);
      if (url.protocol !== 'https:') {
        throw new Error('URL inválida');
      }
      const link = window.document.createElement('a');
      link.href = url.href;
      link.rel = 'noreferrer';
      link.referrerPolicy = 'no-referrer';
      link.click();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !mode || mode === 'history') return;

    if (mode === 'create' && (!file || !originSectorId || title.trim().length < 3)) {
      setError('Informe o título, o setor de origem e o PDF.');
      return;
    }
    if (mode === 'create' && file && file.size > maxUploadMb * 1024 * 1024) {
      setError(`O PDF deve ter até ${maxUploadMb} MB.`);
      return;
    }
    if (mode !== 'create' && !selected) return;
    if ((mode === 'send' || mode === 'forward') && !toSectorId) {
      setError('Selecione o setor de destino.');
      return;
    }

    setBusy(true);
    setError('');
    setSuccess('');

    try {
      if (mode === 'create' && file) {
        const form = new FormData();
        form.append('title', title.trim());
        if (description.trim()) form.append('description', description.trim());
        form.append('originSectorId', originSectorId);
        form.append('file', file);
        await axios.post('/api/documents', form, { timeout: 35000 });
      } else if (mode !== 'create' && selected) {
        const body = {
          version: selected.version,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          ...((mode === 'send' || mode === 'forward')
            ? { toSectorId: Number(toSectorId) }
            : {}),
        };

        await axios.post(`/api/documents/${selected.id}/${mode}`, body, { timeout: 35000 });
      }

      setMode(null);
      setSelected(null);
      setFile(null);
      setSuccess(mode === 'create' ? 'Documento cadastrado com sucesso.' : 'Tramitação realizada com sucesso.');

      try {
        await refresh();
      } catch (err) {
        handleError(err);
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        setMode(null);
        setSelected(null);
        setFile(null);
        try {
          await refresh();
        } catch {
          // Mantém a mensagem de conflito da operação.
        }
      }
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  const filtered = documents.filter((item) => {
    const query = search.trim().toLowerCase();
    const text = [item.id, item.title, item.fileName, item.currentSector.name, item.originSector.name].join(' ').toLowerCase();
    return (!status || item.status === status) && text.includes(query);
  });

  const destinations = sectors.destinationSectors.filter(
    (sector) => sector.id !== selected?.currentSectorId,
  );
  const dialogTitle = mode === 'create'
    ? 'Novo documento'
    : mode === 'history'
      ? 'Histórico de tramitação'
      : mode
        ? actionLabels[mode] + ' documento'
        : '';

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Documentos</Typography>
          <Typography color="text.secondary">Documentos dos setores aos quais você pertence.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" disabled={loading || busy} onClick={reload}>Atualizar</Button>
          {permissions.canCreate && (
            <Button variant="contained" disabled={loading || busy || !sectors.mySectors.length} onClick={() => open('create')}>
              Novo documento
            </Button>
          )}
        </Stack>
      </Box>

      {error && !mode && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
      {!loading && !error && !sectors.mySectors.length && (
        <Alert severity="info" sx={{ mb: 2 }}>Você precisa estar vinculado a um setor ativo para trabalhar com documentos.</Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2, mb: 3 }}>
        {(Object.keys(statuses) as DocumentStatus[]).map((key) => (
          <Card key={key} variant="outlined" sx={{ p: 2.5, borderColor: '#FED7AA' }}>
            <Typography color="text.secondary" variant="body2">{statuses[key].label}</Typography>
            <Typography variant="h4" sx={{ mt: 1, fontWeight: 700, color: '#431407' }}>
              {loading ? '—' : documents.filter((item) => item.status === key).length}
            </Typography>
          </Card>
        ))}
      </Box>

      <Card variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderColor: '#FED7AA' }}>
        <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', sm: 'row' }, mb: 2 }}>
          <TextField label="Pesquisar documentos" value={search} onChange={(event) => setSearch(event.target.value)} size="small" fullWidth />
          <TextField select label="Status" value={status} onChange={(event) => setStatus(event.target.value as DocumentStatus | '')} size="small" sx={{ minWidth: 230 }}>
            <MenuItem value="">Todos</MenuItem>
            {(Object.keys(statuses) as DocumentStatus[]).map((key) => <MenuItem key={key} value={key}>{statuses[key].label}</MenuItem>)}
          </TextField>
        </Box>

        {loading ? (
          <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 820 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Documento</TableCell>
                  <TableCell>Setor atual</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Atualização</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{item.title}</Typography>
                      <Typography variant="caption" color="text.secondary">#{item.id} · {item.fileName}</Typography>
                    </TableCell>
                    <TableCell>{item.currentSector.name}</TableCell>
                    <TableCell><Chip size="small" label={statuses[item.status].label} color={statuses[item.status].color} /></TableCell>
                    <TableCell>{formatDate(item.updatedAt)}</TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 0.5 }}>
                        <Button size="small" disabled={busy} onClick={() => download(item)}>Baixar</Button>
                        <Button size="small" disabled={busy} onClick={() => openHistory(item)}>Histórico</Button>
                        {permissions.canEdit && item.status === 'DRAFT' && (
                          <Button size="small" variant="contained" disabled={busy} onClick={() => open('send', item)}>Enviar</Button>
                        )}
                        {permissions.canEdit && item.status === 'PENDING_RECEIPT' && (
                          <Button size="small" variant="contained" disabled={busy} onClick={() => open('receive', item)}>Receber</Button>
                        )}
                        {permissions.canEdit && item.status === 'RECEIVED' && (
                          <>
                            <Button size="small" variant="contained" disabled={busy} onClick={() => open('forward', item)}>Encaminhar</Button>
                            <Button size="small" variant="outlined" disabled={busy} onClick={() => open('return', item)}>Devolver</Button>
                          </>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
                {!filtered.length && (
                  <TableRow><TableCell colSpan={5} align="center" sx={{ py: 5 }}>Nenhum documento encontrado.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      <Dialog open={mode !== null} onClose={close} fullWidth maxWidth={mode === 'history' ? 'md' : 'sm'}>
        <Box component="form" onSubmit={submit} sx={{ display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
          <DialogTitle sx={{ flexShrink: 0 }}>{dialogTitle}</DialogTitle>
          <DialogContent dividers sx={{ minHeight: 0, overflowY: "auto" }}>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {error && <Alert severity="error">{error}</Alert>}
              {mode === 'create' && (
                <>
                  <TextField label="Título" required value={title} onChange={(event) => setTitle(event.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
                  <TextField label="Descrição" multiline minRows={2} value={description} onChange={(event) => setDescription(event.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }} />
                  <TextField select required label="Setor de origem" value={originSectorId} onChange={(event) => setOriginSectorId(event.target.value)}>
                    {sectors.mySectors.map((sector) => <MenuItem key={sector.id} value={String(sector.id)}>{sector.name}</MenuItem>)}
                  </TextField>
                  <Box sx={{ border: '1px dashed #EA580C', borderRadius: 2, p: 2, bgcolor: '#FFF7ED' }}>
                    <Typography sx={{ fontWeight: 600, mb: 1 }}>Arquivo PDF</Typography>
                    <input type="file" accept=".pdf,application/pdf" aria-label="Selecionar PDF" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Tamanho máximo: {maxUploadMb} MB.</Typography>
                  </Box>
                </>
              )}

              {selected && mode !== 'create' && (
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{selected.title}</Typography>
                  <Typography variant="body2" color="text.secondary">#{selected.id} · {selected.currentSector.name}</Typography>
                  {selected.description && <Typography variant="body2" sx={{ mt: 1 }}>{selected.description}</Typography>}
                </Box>
              )}

              {(mode === 'send' || mode === 'forward') && (
                <TextField select label="Setor de destino" required value={toSectorId} onChange={(event) => setToSectorId(event.target.value)}>
                  {destinations.map((sector) => <MenuItem key={sector.id} value={String(sector.id)}>{sector.name}</MenuItem>)}
                </TextField>
              )}

              {mode === 'receive' && <Typography>Confirma o recebimento deste documento pelo setor atual?</Typography>}
              {mode === 'return' && <Typography>O documento será devolvido automaticamente ao setor que o enviou anteriormente.</Typography>}

              {mode && mode !== 'create' && mode !== 'history' && (
                <TextField label="Observações" multiline minRows={3} value={notes} onChange={(event) => setNotes(event.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }} />
              )}

              {mode === 'history' && (
                busy ? <CircularProgress size={24} /> : history.length ? (
                  <Stack spacing={2} divider={<Divider />}>
                    {history.map((movement) => (
                      <Box key={movement.id} sx={{ borderLeft: '3px solid #EA580C', pl: 2 }}>
                        <Typography sx={{ fontWeight: 700 }}>{movementLabels[movement.type]}</Typography>
                        <Typography variant="body2" color="text.secondary">{formatDate(movement.createdAt)} · {movement.actor.name}</Typography>
                        <Typography variant="body2">
                          {movement.fromSector && movement.fromSector.id !== movement.toSector.id
                            ? `${movement.fromSector.name} → ${movement.toSector.name}`
                            : movement.toSector.name}
                        </Typography>
                        {movement.notes && <Typography sx={{ mt: 0.5 }}>{movement.notes}</Typography>}
                      </Box>
                    ))}
                  </Stack>
                ) : !error ? <Typography>Nenhuma movimentação encontrada.</Typography> : null
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ flexShrink: 0 }}>
            <Button disabled={busy} onClick={close}>{mode === 'history' ? 'Fechar' : 'Cancelar'}</Button>
            {mode && mode !== 'history' && (
              <Button type="submit" variant="contained" disabled={busy}>
                {busy ? 'Aguarde...' : mode === 'create' ? 'Cadastrar' : actionLabels[mode]}
              </Button>
            )}
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}