import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import axios from 'axios';

async function forward(request: Request, method: 'GET' | 'POST') {
  const token = (await cookies()).get('docflow_session')?.value;
  if (!token) return NextResponse.json({ message: 'Sessão inválida.' }, { status: 401 });
  const url = process.env.API_URL;
  if (!url) return NextResponse.json({ message: 'API não configurada.' }, { status: 500 });
  if (method === 'POST' && request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ message: 'Origem inválida.' }, { status: 403 });
  }
  try {
    const body = method === 'POST' ? await request.json().catch(() => null) : undefined;
    if (method === 'POST' && !body) return NextResponse.json({ message: 'Dados inválidos.' }, { status: 400 });
    const response = await axios({ url: `${url}/users`, method, data: body, headers: { Authorization: `Bearer ${token}` }, timeout: 10000 });
    return NextResponse.json(response.data, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response && [400, 401, 403, 404, 409, 429].includes(error.response.status)) {
      return NextResponse.json({ message: error.response.data?.message ?? 'Operação recusada.' }, { status: error.response.status });
    }
    return NextResponse.json({ message: 'Serviço indisponível.' }, { status: 502 });
  }
}
export function GET(request: Request) { return forward(request, 'GET'); }
export function POST(request: Request) { return forward(request, 'POST'); }