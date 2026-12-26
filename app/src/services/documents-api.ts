import 'server-only';
import axios from 'axios';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const maxUploadMb = process.env.NEXT_PUBLIC_MAX_UPLOAD_MB === '4' ? 4 : 10;
const maxUploadBytes = maxUploadMb * 1024 * 1024;
const maxRequestBytes = maxUploadBytes + 1024 * 1024;

export function docResponse(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

type BodyKind = 'multipart' | 'json';

export async function proxyDocuments(
  path: string,
  method: 'GET' | 'POST',
  request?: Request,
  bodyKind?: BodyKind,
) {
  const token = (await cookies()).get('docflow_session')?.value;
  if (!token) {
    return docResponse({ message: 'Sessão inválida.' }, 401);
  }

  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    return docResponse({ message: 'API não configurada.' }, 500);
  }

  let body: unknown;

  if (request && bodyKind) {
    const length = Number(request.headers.get('content-length') ?? '0');
    if (length > maxRequestBytes) {
      return docResponse({ message: `Arquivo superior ao limite de ${maxUploadMb} MB.` }, 413);
    }

    try {
      if (bodyKind === 'multipart') {
        const data = await request.formData();
        const file = data.get('file');

        if (!(file instanceof File) || file.size === 0) {
          return docResponse({ message: 'Selecione um arquivo PDF.' }, 400);
        }

        if (file.size > maxUploadBytes) {
          return docResponse({ message: `Arquivo superior a ${maxUploadMb} MB.` }, 413);
        }

        body = data;
      } else {
        body = await request.json();
      }
    } catch {
      return docResponse({ message: 'Dados da requisição inválidos.' }, 400);
    }
  }

  try {
    const response = await axios.request<unknown>({
      url: `${apiUrl.replace(/\/+$/, '')}/documents${path}`,
      method,
      data: body,
      headers: { Authorization: `Bearer ${token}` },
      timeout: 30000,
      maxBodyLength: maxRequestBytes,
      maxRedirects: 0,
    });

    return docResponse(response.data, response.status);
  } catch (error) {
    if (axios.isAxiosError<{ message?: unknown }>(error)) {
      const status = error.response?.status;
      if (status && [400, 401, 403, 404, 409, 413, 415, 422, 429].includes(status)) {
        const message = error.response?.data?.message;
        return docResponse({
          message:
            typeof message === 'string' ||
            (Array.isArray(message) && message.every((item) => typeof item === 'string'))
              ? message
              : 'Não foi possível realizar a operação.',
        }, status);
      }
    }

    return docResponse({ message: 'Não foi possível conectar à API de documentos.' }, 502);
  }
}