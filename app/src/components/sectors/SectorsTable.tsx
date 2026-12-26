'use client';
import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { Box, Typography, Button, TextField, Alert, Card, Table, TableBody, TableCell, TableHead, TableRow, TableContainer, Chip, Dialog, DialogTitle, DialogContent, DialogActions, Stack, CircularProgress, Switch, FormControlLabel } from '@mui/material';
import type { Sector, SectorPermissions } from '../../types/sector';
function message(error: unknown) {
  if (axios.isAxiosError(error)) {
    const m = error.response?.data?.message;
    if (typeof m === 'string') return m;
    if (Array.isArray(m)) return m.join(' ');
  }
  return 'Não foi possível concluir a operação.';
}
export default function SectorsTable({ permissions }: { permissions: SectorPermissions }) {
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Sector | null>(null);
  const [deleting, setDeleting] = useState<Sector | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  async function refresh() {
    const { data } = await axios.get<Sector[]>('/api/sectors');
    setSectors(data);
  }
  useEffect(() => {
    const controller = new AbortController();
    axios.get<Sector[]>('/api/sectors', { signal: controller.signal }).then(({ data }) => setSectors(data)).catch(e => { if (!axios.isCancel(e)) setError(message(e)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  function show(sector: Sector | null) {
    setEditing(sector); setName(sector?.name ?? ''); setDescription(sector?.description ?? ''); setActive(sector?.active ?? true); setError(''); setSuccess(''); setOpen(true);
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (busy || !name.trim()) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      const body = { name: name.trim(), description: description.trim() };
      if (editing) await axios.patch(`/api/sectors/${editing.id}`, { ...body, active });
      else await axios.post('/api/sectors', body);
      setOpen(false); setSuccess('Setor salvo com sucesso.'); await refresh();
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  async function remove() {
    if (!deleting || busy) return;
    setBusy(true); setError(''); setSuccess('');
    try { await axios.delete(`/api/sectors/${deleting.id}`); setDeleting(null); setSuccess('Setor excluído com sucesso.'); await refresh(); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  const filtered = sectors.filter(s => `${s.name} ${s.description ?? ''}`.toLowerCase().includes(search.toLowerCase()));
  return <Stack spacing={3}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
      <Box><Typography variant="h4" sx={{ fontWeight: 700 }}>Setores</Typography><Typography>Gerencie os departamentos do DocFlow.</Typography></Box>
      {permissions.canCreate && <Button variant="contained" onClick={() => show(null)}>Novo setor</Button>}
    </Box>
    {error && !open && !deleting && <Alert severity="error">{error}</Alert>}
    {success && <Alert severity="success">{success}</Alert>}
    <Card sx={{ p: 3 }}>
      <TextField fullWidth size="small" placeholder="Pesquisar setor" value={search} onChange={e => setSearch(e.target.value)} />
      {loading ? <Box sx={{ p: 3, textAlign: 'center' }}><CircularProgress /></Box> : <TableContainer><Table><TableHead><TableRow><TableCell>Nome</TableCell><TableCell>Descrição</TableCell><TableCell>Status</TableCell><TableCell align="right">Ações</TableCell></TableRow></TableHead><TableBody>
        {filtered.map(s => <TableRow key={s.id}><TableCell>{s.name}</TableCell><TableCell>{s.description || '—'}</TableCell><TableCell><Chip label={s.active ? 'Ativo' : 'Inativo'} color={s.active ? 'success' : 'default'} size="small" /></TableCell><TableCell align="right">{permissions.canEdit && <Button onClick={() => show(s)}>Editar</Button>}{permissions.canDelete && <Button color="error" onClick={() => { setError(''); setSuccess(''); setDeleting(s); }}>Excluir</Button>}</TableCell></TableRow>)}
        {!filtered.length && <TableRow><TableCell colSpan={4}>Nenhum setor encontrado.</TableCell></TableRow>}
      </TableBody></Table></TableContainer>}
    </Card>
    <Dialog open={open} onClose={() => { if (!busy) setOpen(false); }} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={save}><DialogTitle>{editing ? 'Editar setor' : 'Novo setor'}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}>{error && <Alert severity="error">{error}</Alert>}<TextField label="Nome do setor" required value={name} onChange={e => setName(e.target.value)} fullWidth /><TextField label="Descrição" multiline rows={3} value={description} onChange={e => setDescription(e.target.value)} fullWidth />{editing && <FormControlLabel control={<Switch checked={active} onChange={e => setActive(e.target.checked)} />} label="Setor ativo" />}</Stack></DialogContent><DialogActions><Button disabled={busy} onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" variant="contained" disabled={busy || !name.trim()}>Salvar</Button></DialogActions></Box>
    </Dialog>
    <Dialog open={!!deleting} onClose={() => { if (!busy) setDeleting(null); }} fullWidth maxWidth="sm"><DialogTitle>Excluir setor</DialogTitle><DialogContent>{error && <Alert severity="error">{error}</Alert>}<Typography>Confirma a exclusão do setor {deleting?.name}?</Typography></DialogContent><DialogActions><Button disabled={busy} onClick={() => setDeleting(null)}>Cancelar</Button><Button color="error" variant="contained" disabled={busy} onClick={remove}>Excluir</Button></DialogActions></Dialog>
  </Stack>;
}