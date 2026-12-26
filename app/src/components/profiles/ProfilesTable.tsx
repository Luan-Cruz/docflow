'use client';
import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { Box, Typography, Button, TextField, Alert, Card, Table, TableBody, TableCell, TableHead, TableRow, TableContainer, Dialog, DialogTitle, DialogContent, DialogActions, Stack, CircularProgress, Checkbox } from '@mui/material';
import type { Profile, Screen, ProfilePermission, SaveProfile } from '../../types/profile';

const actions = ['canView', 'canCreate', 'canEdit', 'canDelete'] as const;
const labels = ['Visualizar', 'Cadastrar', 'Editar', 'Excluir'];
type ListedProfile = Profile & { _count?: { users: number } };
type Props = { canCreate: boolean; canEdit: boolean; canDelete: boolean };

function messageOf(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(' ');
  }
  return 'Não foi possível concluir a operação.';
}

export default function ProfilesTable({ canCreate, canEdit, canDelete }: Props) {
  const router = useRouter();
  const [profiles, setProfiles] = useState<ListedProfile[]>([]);
  const [screens, setScreens] = useState<Screen[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<ListedProfile | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [permissions, setPermissions] = useState<ProfilePermission[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      axios.get<ListedProfile[]>('/api/profiles/manage', { signal: controller.signal }),
      axios.get<Screen[]>('/api/profiles/screens', { signal: controller.signal }),
    ]).then(([p, s]) => { setProfiles(p.data); setScreens(s.data); })
      .catch(err => { if (!axios.isCancel(err)) { if (axios.isAxiosError(err) && err.response?.status === 401) router.replace('/login'); else setError(messageOf(err)); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [router]);

  function open(next: 'create' | 'edit' | 'delete', profile: ListedProfile | null = null) {
    setSelected(profile); setName(profile?.name ?? ''); setDescription(profile?.description ?? '');
    setPermissions(screens.map(screen => {
      const p = profile?.permissions.find(item => item.screenId === screen.id);
      return { screenId: screen.id, canView: p?.canView ?? false, canCreate: p?.canCreate ?? false, canEdit: p?.canEdit ?? false, canDelete: p?.canDelete ?? false };
    }));
    setError(''); setSuccess(''); setMode(next);
  }

  function toggle(screenId: number, action: typeof actions[number], checked: boolean) {
    setPermissions(old => old.map(p => {
      if (p.screenId !== screenId) return p;
      if (action === 'canView' && !checked) return { ...p, canView: false, canCreate: false, canEdit: false, canDelete: false };
      return { ...p, [action]: checked };
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !mode) return;
    if ((mode === 'create' && !canCreate) || (mode === 'edit' && !canEdit) || (mode === 'delete' && !canDelete)) return;
    setBusy(true); setError(''); setSuccess('');
    const payload: SaveProfile = { name: name.trim(), description: description.trim(), permissions: permissions.filter(p => p.canView) };
    try {
      if (mode === 'create') await axios.post('/api/profiles/manage', payload);
      else if (mode === 'edit' && selected) await axios.patch(`/api/profiles/${selected.id}`, payload);
      else if (mode === 'delete' && selected) await axios.delete(`/api/profiles/${selected.id}`);
      setMode(null); setSuccess('Operação realizada com sucesso.');
      const { data } = await axios.get<ListedProfile[]>('/api/profiles/manage');
      setProfiles(data);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) router.replace('/login');
      else setError(messageOf(err));
    } finally { setBusy(false); }
  }

  const filtered = profiles.filter(p => `${p.name} ${p.description ?? ''}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box><Typography variant="h4" sx={{ fontWeight: 700 }}>Perfis e permissões</Typography><Typography>Gerencie os acessos do DocFlow.</Typography></Box>
        {canCreate && <Button variant="contained" disabled={loading || !screens.length} onClick={() => open('create')}>Novo perfil</Button>}
      </Box>
      {error && !mode && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
      <Card sx={{ p: 3 }}>
        <TextField label="Pesquisar perfil" value={search} onChange={e => setSearch(e.target.value)} fullWidth size="small" sx={{ mb: 2 }} />
        {loading ? <CircularProgress /> : <TableContainer><Table><TableHead><TableRow><TableCell>Nome</TableCell><TableCell>Descrição</TableCell><TableCell>Usuários</TableCell><TableCell>Telas liberadas</TableCell><TableCell align="right">Ações</TableCell></TableRow></TableHead><TableBody>
          {filtered.map(p => { const protectedProfile = p.name.toLowerCase() === 'administrador'; return <TableRow key={p.id}><TableCell>{p.name}</TableCell><TableCell>{p.description ?? '—'}</TableCell><TableCell>{p._count?.users ?? '—'}</TableCell><TableCell>{p.permissions.filter(item => item.canView).length}</TableCell><TableCell align="right"><Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>{canEdit && <Button size="small" disabled={protectedProfile || !screens.length} onClick={() => open('edit', p)}>Editar</Button>}{canDelete && <Button size="small" color="error" disabled={protectedProfile || (p._count?.users ?? 0) > 0} onClick={() => open('delete', p)}>Excluir</Button>}</Stack></TableCell></TableRow>; })}
          {!filtered.length && <TableRow><TableCell colSpan={5} align="center">Nenhum perfil encontrado.</TableCell></TableRow>}
        </TableBody></Table></TableContainer>}
      </Card>
      <Dialog open={mode !== null} onClose={() => { if (!busy) setMode(null); }} fullWidth maxWidth="md">
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{mode === 'create' ? 'Novo perfil' : mode === 'edit' ? 'Editar perfil' : 'Excluir perfil'}</DialogTitle>
          <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {mode === 'delete' ? <Typography>Confirma a exclusão do perfil {selected?.name}?</Typography> : <>
              <TextField label="Nome do perfil" required value={name} onChange={e => setName(e.target.value)} />
              <TextField label="Descrição" multiline minRows={2} value={description} onChange={e => setDescription(e.target.value)} />
              <Typography sx={{ fontWeight: 600 }}>Permissões de acesso</Typography>
              <TableContainer><Table size="small"><TableHead><TableRow><TableCell>Tela</TableCell>{labels.map(label => <TableCell key={label} align="center">{label}</TableCell>)}</TableRow></TableHead><TableBody>
                {screens.map(screen => { const p = permissions.find(item => item.screenId === screen.id); return <TableRow key={screen.id}><TableCell>{screen.name}</TableCell>{actions.map((action, i) => <TableCell key={action} align="center"><Checkbox checked={p?.[action] ?? false} disabled={busy || (action !== 'canView' && !p?.canView)} onChange={(_, checked) => toggle(screen.id, action, checked)} slotProps={{ input: { 'aria-label': `${screen.name}: ${labels[i]}` } }} /></TableCell>)}</TableRow>; })}
              </TableBody></Table></TableContainer>
            </>}
          </Stack></DialogContent>
          <DialogActions><Button disabled={busy} onClick={() => setMode(null)}>Cancelar</Button><Button type="submit" variant="contained" color={mode === 'delete' ? 'error' : 'primary'} disabled={busy || (mode !== 'delete' && name.trim().length < 3)}>{busy ? 'Aguarde...' : mode === 'delete' ? 'Excluir' : 'Salvar'}</Button></DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}