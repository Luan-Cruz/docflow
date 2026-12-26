import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import axios from 'axios';

type Context = { params: Promise<{ id: string }> };
async function forward(request: Request, context: Context, method: 'PATCH' | 'DELETE') {
  const token = (await cookies()).get('docflow_session')?.value;
  if (!token) return NextResponse.json({ message: 'Sessão inválida.' }, { status: 401 });
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ message: 'Origem inválida.' }, { status: 403 });
  const { id } = await context.params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) return NextResponse.json({ message: 'ID inválido.' }, { status: 400 });
  const url = process.env.API_URL;
  if (!url) return NextResponse.json({ message: 'API não configurada.' }, { status: 500 });
  try {
    const body = method === 'PATCH' ? await request.json().catch(() => null) : undefined;
    if (method === 'PATCH' && !body) return NextResponse.json({ message: 'Dados inválidos.' }, { status: 400 });
    const response = await axios({ url: `${url}/users/${id}`, method, data: body, headers: { Authorization: `Bearer ${token}` }, timeout: 10000 });
    if (response.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json(response.data, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response && [400, 401, 403, 404, 409, 429].includes(error.response.status)) return NextResponse.json({ message: error.response.data?.message ?? 'Operação recusada.' }, { status: error.response.status });
    return NextResponse.json({ message: 'Serviço indisponível.' }, { status: 502 });
  }
}
export function PATCH(request: Request, context: Context) { return forward(request, context, 'PATCH'); }
export function DELETE(request: Request, context: Context) { return forward(request, context, 'DELETE'); }