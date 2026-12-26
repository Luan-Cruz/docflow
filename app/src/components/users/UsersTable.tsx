'use client';
import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { Box, Typography, Button, TextField, Alert, Card, Table, TableBody, TableCell, TableHead, TableRow, TableContainer, Chip, Dialog, DialogTitle, DialogContent, DialogActions, Stack, CircularProgress, MenuItem, Switch, FormControlLabel, Checkbox, FormGroup } from '@mui/material';
import type { Sector } from '../../types/sector';
import type { User, UserPermissions, Profile } from '../../types/user';

function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(' ');
  }
  return 'Não foi possÃvel concluir a operação.';
}
export default function UsersTable({ permissions, currentUserId }: { permissions: UserPermissions; currentUserId: number }) {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profilesReady, setProfilesReady] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [mode, setMode] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(false);
  const [profileId, setProfileId] = useState('');
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [sectorsReady, setSectorsReady] = useState(false);
  const [sectorIds, setSectorIds] = useState<number[]>([]);
  const canManage = permissions.canManageAccess;
  const isSelf = selected?.id === currentUserId;

  useEffect(() => {
    const controller = new AbortController();
    axios.get<User[]>('/api/users', { signal: controller.signal }).then(({ data }) => setUsers(data)).catch(err => {
      if (axios.isCancel(err)) return;
      if (axios.isAxiosError(err) && err.response?.status === 401) router.replace('/login');
      else setError(errorMessage(err));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    if (canManage) axios.get<Profile[]>('/api/profiles', { signal: controller.signal }).then(({ data }) => { setProfiles(data); setProfilesReady(true); }).catch(err => {
      if (!axios.isCancel(err)) setError(errorMessage(err));
    });
    if (permissions.canManageSectors) axios.get<Sector[]>('/api/sectors', { signal: controller.signal }).then(({ data }) => { setSectors(data.filter(s => s.active)); setSectorsReady(true); }).catch(err => {
      if (!axios.isCancel(err)) setSectorsReady(false);
    });
    return () => controller.abort();
  }, [router, canManage, permissions.canManageSectors]);

  function open(next: 'create' | 'edit' | 'delete', user: User | null = null) {
    setSelected(user); setName(user?.name ?? ''); setEmail(user?.email ?? ''); setPassword('');
    setActive(user?.active ?? false); setProfileId(user?.profileId == null ? '' : String(user.profileId));
    setSectorIds(user?.sectors.map(link => link.sectorId) ?? []);
    setError(''); setSuccess(''); setMode(next);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      if (mode === 'create') await axios.post('/api/users', { name: name.trim(), email: email.trim(), password });
      else if (mode === 'edit' && selected) {
        const payload: { name: string; email?: string; active?: boolean; profileId?: number; sectorIds?: number[] } = { name: name.trim() };
        if (canManage) {
          if (email.trim() !== (selected.email ?? '')) payload.email = email.trim();
          if (!isSelf) {
            if (active !== selected.active) payload.active = active;
            if (profileId && Number(profileId) !== selected.profileId) payload.profileId = Number(profileId);
            if (active && !profileId) throw new Error('Selecione um perfil antes de ativar a conta.');
          }
        }
        if (permissions.canManageSectors && !isSelf && sectorsReady) {
          const original = selected.sectors.map(link => link.sectorId);
          if (original.length !== sectorIds.length || original.some(id => !sectorIds.includes(id))) {
            if (sectorIds.some(id => !sectors.some(sector => sector.id === id))) throw new Error('Remova os setores inativos antes de salvar os novos vínculos.');
            payload.sectorIds = sectorIds;
          }
        }
        await axios.patch(`/api/users/${selected.id}`, payload);
      } else if (mode === 'delete' && selected) await axios.delete(`/api/users/${selected.id}`);
      setMode(null); setPassword(''); setSuccess('Operação realizada com sucesso.');
      const { data } = await axios.get<User[]>('/api/users');
      setUsers(data);
      router.refresh();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) router.replace('/login');
      else setError(err instanceof Error && !axios.isAxiosError(err) ? err.message : errorMessage(err));
    } finally { setBusy(false); }
  }
  const filtered = users.filter(user => `${user.name} ${user.email ?? ''} ${user.profile?.name ?? ''}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box><Typography variant="h4" sx={{ fontWeight: 700 }}>Usuários</Typography><Typography>Gerencie os usuários do DocFlow.</Typography></Box>
        {permissions.canCreate && <Button variant="contained" onClick={() => open('create')}>Novo usuário</Button>}
      </Box>
      {error && !mode && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
      <Card sx={{ p: 3 }}>
        <TextField label="Pesquisar usuário" value={search} onChange={e => setSearch(e.target.value)} fullWidth size="small" sx={{ mb: 2 }} />
        {loading ? <CircularProgress /> : <TableContainer><Table><TableHead><TableRow><TableCell>Nome</TableCell><TableCell>E-mail</TableCell><TableCell>Perfil</TableCell><TableCell>Setores</TableCell><TableCell>Status</TableCell><TableCell align="right">Ações</TableCell></TableRow></TableHead><TableBody>
          {filtered.map(user => <TableRow key={user.id}><TableCell>{user.name}</TableCell><TableCell>{user.email ?? '—'}</TableCell><TableCell>{user.profile?.name ?? 'Sem perfil'}</TableCell><TableCell><Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.5 }}>{user.sectors.length ? user.sectors.map(link => <Chip key={link.sectorId} size="small" label={link.sector.name + (link.sector.active ? '' : ' (inativo)')} />) : 'Sem setor'}</Stack></TableCell><TableCell><Chip size="small" label={user.active ? 'Ativo' : 'Inativo'} color={user.active ? 'success' : 'default'} /></TableCell><TableCell align="right"><Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>{permissions.canEdit && <Button size="small" onClick={() => open('edit', user)}>Editar</Button>}{permissions.canDelete && canManage && <Button size="small" color="error" disabled={user.id === currentUserId} onClick={() => open('delete', user)}>Excluir</Button>}</Stack></TableCell></TableRow>)}
          {!filtered.length && <TableRow><TableCell colSpan={6} align="center">Nenhum usuário encontrado.</TableCell></TableRow>}
        </TableBody></Table></TableContainer>}
      </Card>
      <Dialog open={mode !== null} onClose={() => { if (!busy) { setMode(null); setPassword(''); } }} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{mode === 'create' ? 'Novo usuário' : mode === 'edit' ? 'Editar usuário' : 'Excluir usuário'}</DialogTitle>
          <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {mode === 'delete' ? <Typography>Confirma a exclusão de {selected?.name}? Esta ação não pode ser desfeita.</Typography> : <TextField label="Nome" required value={name} onChange={e => setName(e.target.value)} />}
            {(mode === 'create' || (mode === 'edit' && canManage)) && <TextField label="E-mail" type="email" required={mode === 'create' || active} value={email} onChange={e => setEmail(e.target.value)} />}
            {mode === 'create' && <TextField label="Senha" type="password" autoComplete="new-password" required value={password} onChange={e => setPassword(e.target.value)} helperText="MÃnimo de 8 caracteres." />}
            {mode === 'edit' && canManage && <>
              {!profilesReady && !isSelf && <Alert severity="warning">Perfis indisponÃveis. Recarregue a página para administrar acessos.</Alert>}
              <TextField select label="Perfil de acesso" value={profileId} disabled={isSelf || !profilesReady || busy} onChange={e => setProfileId(e.target.value)}>
                <MenuItem value="" disabled>Selecione um perfil</MenuItem>
                {profiles.map(profile => <MenuItem key={profile.id} value={String(profile.id)}>{profile.name}</MenuItem>)}
                {!profiles.some(p => String(p.id) === profileId) && profileId && <MenuItem value={profileId}>{selected?.profile?.name ?? 'Perfil atual'}</MenuItem>}
              </TextField>
              <FormControlLabel label="Usuário ativo" control={<Switch checked={active} disabled={isSelf || !profilesReady || busy} onChange={e => setActive(e.target.checked)} />} />
              {isSelf && <Alert severity="info">Você não pode alterar o perfil ou desativar sua própria conta.</Alert>}
            </>}
            {mode === 'edit' && permissions.canManageSectors && !isSelf && <>
              <Typography sx={{ fontWeight: 600 }}>Setores vinculados</Typography>
              {!sectorsReady ? <Alert severity="warning">Setores indisponíveis. Os vínculos atuais serão preservados.</Alert> : <FormGroup>
                {[...sectors, ...(selected?.sectors.filter(link => !sectors.some(s => s.id === link.sectorId)).map(link => link.sector) ?? [])].map(sector => <FormControlLabel key={sector.id} label={sector.name + (sector.active ? '' : ' (inativo)')} control={<Checkbox checked={sectorIds.includes(sector.id)} disabled={busy || (!sector.active && !sectorIds.includes(sector.id))} onChange={(_, checked) => setSectorIds(prev => checked ? [...prev, sector.id] : prev.filter(id => id !== sector.id))} />} />)}
              </FormGroup>}
            </>}
          </Stack></DialogContent>
          <DialogActions><Button disabled={busy} onClick={() => { setMode(null); setPassword(''); }}>Cancelar</Button><Button type="submit" variant="contained" color={mode === 'delete' ? 'error' : 'primary'} disabled={busy || (mode === 'create' && password.length < 8)}>{busy ? 'Aguarde...' : mode === 'delete' ? 'Excluir' : 'Salvar'}</Button></DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}