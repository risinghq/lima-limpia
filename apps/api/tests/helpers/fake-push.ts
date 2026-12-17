/**
 * A stand-in for Google's token endpoint and FCM HTTP v1. It records each message, answers 404
 * UNREGISTERED for a token named in DEAD_TOKEN, and lists what it received at GET /sent.
 */
export const DEAD_TOKEN = 'dead-token';

export interface SentPush {
  token: string;
  title: string;
  body: string;
}

async function privateKeyPem(): Promise<string> {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const der = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64');
  return `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)?.join('\n')}\n-----END PRIVATE KEY-----\n`;
}

export async function startFakePush() {
  const sent: SentPush[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (request.method === 'POST' && pathname === '/token') {
        return Response.json({ access_token: 'fake-access-token', expires_in: 3600 });
      }
      if (request.method === 'POST' && pathname.endsWith('/messages:send')) {
        const { message } = (await request.json()) as {
          message: { token: string; notification: { title: string; body: string } };
        };
        if (message.token.includes(DEAD_TOKEN)) {
          return Response.json({ error: { status: 'NOT_FOUND' } }, { status: 404 });
        }
        sent.push({ token: message.token, ...message.notification });
        return Response.json({ name: 'projects/test/messages/1' });
      }
      if (request.method === 'GET' && pathname === '/sent') {
        return Response.json(sent);
      }
      return new Response('not found', { status: 404 });
    },
  });
  const serviceAccount = JSON.stringify({
    project_id: 'test',
    client_email: 'push@test.iam.gserviceaccount.com',
    private_key: await privateKeyPem(),
    token_uri: `${server.url.origin}/token`,
  });
  return { server, env: { FCM_SERVICE_ACCOUNT: serviceAccount, FCM_URL: server.url.origin } };
}

/** The messages the fake has received, read by a test from FCM_URL. */
export async function sentPushes(): Promise<SentPush[]> {
  const response = await fetch(`${process.env.FCM_URL}/sent`);
  return (await response.json()) as SentPush[];
}
