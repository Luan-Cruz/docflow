import { proxyDocuments } from '../../../../services/documents-api';

export const runtime = 'nodejs';

export async function GET() {
  return proxyDocuments('/sectors', 'GET');
}