import 'dotenv/config';

// O modo demonstracao e limitado a 4 MB. O ambiente local mantem 10 MB.
export function uploadLimitMb(): number {
  return process.env.DOCFLOW_MAX_UPLOAD_MB === '4' ? 4 : 10;
}