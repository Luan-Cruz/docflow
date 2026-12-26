import {
  docResponse,
  proxyDocuments,
} from '../../../../../services/documents-api';

export const runtime = 'nodejs';

type Context = {
  params: Promise<{ id: string; action: string }>;
};

function validId(id: string) {
  return /^[1-9]\d*$/.test(id) && Number(id) <= 2147483647;
}

export async function GET(_request: Request, context: Context) {
  const { id, action } = await context.params;

  if (!validId(id) || !['history', 'download'].includes(action)) {
    return docResponse({ message: 'Rota não encontrada.' }, 404);
  }

  return proxyDocuments(`/${id}/${action}`, 'GET');
}

export async function POST(request: Request, context: Context) {
  const { id, action } = await context.params;

  if (!validId(id) || !['send', 'receive', 'forward', 'return'].includes(action)) {
    return docResponse({ message: 'Rota não encontrada.' }, 404);
  }

  return proxyDocuments(`/${id}/${action}`, 'POST', request, 'json');
}