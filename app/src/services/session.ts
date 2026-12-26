import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export type Session = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  profile: { id: number; name: string; permissions: { canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean; screen: { key: string; name: string } }[] } | null;
};

export async function requireSession(): Promise<Session> {
  const token = (await cookies()).get('docflow_session')?.value;
  if (!token) redirect('/login');
  const apiUrl = process.env.API_URL;
  if (!apiUrl) throw new Error('API não configurada.');
  const response = await fetch(`${apiUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401 || response.status === 403) redirect('/login');
  if (!response.ok) throw new Error('Serviço de autenticação indisponível.');
  const session: Session = await response.json();
  if (!session.active) redirect('/login');
  return session;
}