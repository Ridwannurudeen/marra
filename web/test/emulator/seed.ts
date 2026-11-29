import { GoogleAuthProvider, signInWithCredential, type Auth } from 'firebase/auth';
import { Timestamp } from 'firebase/firestore';
export async function google(auth: Auth, subject: string) {
  const encoded = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = `${encoded({ alg: 'none', typ: 'JWT' })}.${encoded({ sub: subject, email: `${subject}@example.test`, email_verified: true, aud: 'demo-marra-web', iss: 'https://accounts.google.com' })}.`;
  await signInWithCredential(auth, GoogleAuthProvider.credential(token));
}
function value(item: unknown): object {
  if (item === null) return { nullValue: null };
  if (item instanceof Timestamp) return { timestampValue: item.toDate().toISOString() };
  if (typeof item === 'string') return { stringValue: item };
  if (typeof item === 'boolean') return { booleanValue: item };
  if (typeof item === 'number') return Number.isInteger(item) ? { integerValue: String(item) } : { doubleValue: item };
  if (Array.isArray(item)) return { arrayValue: { values: item.map(value) } };
  if (item && typeof item === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(item).map(([key, entry]) => [key, value(entry)])) } };
  throw new Error('Unsupported seed value');
}
export async function seedDocuments(documents: Record<string, object>) {
  for (const [path, data] of Object.entries(documents)) {
    const response = await fetch(`http://127.0.0.1:8080/v1/projects/demo-marra-web/databases/(default)/documents/${path}`, {
      method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, entry]) => [key, value(entry)])) }),
    });
    if (!response.ok) throw new Error(`Admin fixture ${path}: ${response.status} ${await response.text()}`);
  }
}
