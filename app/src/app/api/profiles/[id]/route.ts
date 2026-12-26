import axios from 'axios';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

type Context = { params: Promise<{ id: string }> };

async function forward(method: 'PATCH' | 'DELETE', request: Request, context: Context) {
  const token = (await cookies()).get('docflow_session')?.value;
  if (!token) return NextResponse.json({ message: 'Sessão inválida.' }, { status: 401 });
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return NextResponse.json({ message: 'API não configurada.' }, { status: 500 });
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ message: 'ID inválido.' }, { status: 400 });
  try {
    const data = method === 'PATCH' ? await request.json() : undefined;
    const response = await axios({
      method,
      url: `${apiUrl}/profiles/${id}`,
      data,
      headers: { Authorization: `Bearer ${token}` },
      timeout: 10000,
    });
    if (response.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json(response.data ?? null, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ message: 'JSON inválido.' }, { status: 400 });
    if (axios.isAxiosError(error) && error.response) {
      const status = error.response.status;
      if (status >= 400 && status < 500) return NextResponse.json(error.response.data ?? { message: 'Operação recusada.' }, { status });
    }
    return NextResponse.json({ message: 'Não foi possível concluir a operação.' }, { status: 502 });
  }
}

export async function PATCH(request: Request, context: Context) {
  return forward('PATCH', request, context);
}

export async function DELETE(request: Request, context: Context) {
  return forward('DELETE', request, context);
}