import axios from 'axios';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

async function forward(method: string, path: string, request?: Request) {
  const token = (await cookies()).get('docflow_session')?.value;
  if (!token) return NextResponse.json({ message: 'Sessão inválida.' }, { status: 401 });
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return NextResponse.json({ message: 'API não configurada.' }, { status: 500 });
  let body: unknown;
  if (request) {
    try { body = await request.json(); }
    catch { return NextResponse.json({ message: 'JSON inválido.' }, { status: 400 }); }
  }
  try {
    const response = await axios({ method, url: `${apiUrl}${path}`, data: body,
      headers: { Authorization: `Bearer ${token}` }, timeout: 10000 });
    if (response.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json(response.data, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response && error.response.status < 500) {
      return NextResponse.json({ message: error.response.data?.message ?? 'Operação não autorizada.' }, { status: error.response.status });
    }
    return NextResponse.json({ message: 'Não foi possível comunicar com a API.' }, { status: 502 });
  }
}
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ message: 'ID inválido.' }, { status: 400 });
  return forward('PATCH', `/sectors/${id}`, request);
}
export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ message: 'ID inválido.' }, { status: 400 });
  return forward('DELETE', `/sectors/${id}`);
}