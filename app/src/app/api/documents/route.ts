import { proxyDocuments } from '../../../services/documents-api';

export const runtime = 'nodejs';

export async function GET() {
  return proxyDocuments('', 'GET');
}

export async function POST(request: Request) {
  return proxyDocuments('', 'POST', request, 'multipart');
}