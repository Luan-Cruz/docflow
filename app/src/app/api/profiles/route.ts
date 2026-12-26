import axios from 'axios';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET() {
  const token = (await cookies()).get('docflow_session')?.value;
  if (!token) return NextResponse.json({ message: 'Sessão inválida.' }, { status: 401 });
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return NextResponse.json({ message: 'API não configurada.' }, { status: 500 });
  try {
    const { data } = await axios.get(`${apiUrl}/profiles`, {
      headers: { Authorization: `Bearer ${token}` }, timeout: 10000,
    });
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      const status = error.response.status;
      if (status === 401 || status === 403) return NextResponse.json({ message: 'Acesso não autorizado.' }, { status });
    }
    return NextResponse.json({ message: 'Não foi possível consultar os perfis.' }, { status: 502 });
  }
}