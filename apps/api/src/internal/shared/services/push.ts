import type { FcmServiceAccount, PushConfig } from '@/internal/shared/config/config';

export interface PushMessage {
  title: string;
  body: string;
}

interface AccessToken {
  value: string;
  expiresAt: number;
}

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TIMEOUT_MS = 10_000;

function base64url(data: ArrayBuffer | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  return Buffer.from(bytes).toString('base64url');
}

function pemToDer(pem: string): ArrayBuffer {
  const body = pem.replaceAll(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replaceAll(/\s+/g, '');
  const der = Buffer.from(body, 'base64');
  return der.buffer.slice(der.byteOffset, der.byteOffset + der.byteLength);
}

/**
 * Sends notifications through FCM HTTP v1. FCM reaches iOS too, through the APNs key in the
 * Firebase project, so one sender and one credential cover both platforms.
 */
export class PushClient {
  private readonly account: FcmServiceAccount | undefined;
  private readonly fcmUrl: string;
  private accessToken: AccessToken | undefined;

  constructor(
    config: PushConfig,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.account = config.serviceAccount;
    this.fcmUrl = config.fcmUrl;
  }

  get enabled(): boolean {
    return this.account !== undefined;
  }

  /** Sends one message to each token and returns the tokens FCM says are gone. */
  async send(tokens: readonly string[], message: PushMessage): Promise<string[]> {
    const account = this.account;
    if (!account || tokens.length === 0) {
      return [];
    }
    const accessToken = await this.getAccessToken(account);
    const url = `${this.fcmUrl}/v1/projects/${account.projectId}/messages:send`;
    const results = await Promise.allSettled(tokens.map((token) => this.sendOne(url, accessToken, token, message)));

    const dead: string[] = [];
    results.forEach((result, index) => {
      const token = tokens[index];
      if (result.status === 'fulfilled') {
        if (result.value === 'dead' && token) {
          dead.push(token);
        }
      } else {
        console.error('Push send failed:', result.reason);
      }
    });
    return dead;
  }

  private async sendOne(
    url: string,
    accessToken: string,
    token: string,
    message: PushMessage,
  ): Promise<'sent' | 'dead'> {
    const response = await this.fetcher(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          token,
          notification: { title: message.title, body: message.body },
          android: { priority: 'high' },
          apns: { headers: { 'apns-priority': '10' } },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) {
      return 'sent';
    }
    // FCM answers 404 UNREGISTERED for an uninstalled app and 400 INVALID_ARGUMENT for a token
    // that was never valid. Either way the token will never work again.
    if (response.status === 404 || response.status === 400) {
      return 'dead';
    }
    throw new Error(`FCM answered ${response.status}: ${await response.text()}`);
  }

  private async getAccessToken(account: FcmServiceAccount): Promise<string> {
    if (this.accessToken && this.accessToken.expiresAt > Date.now()) {
      return this.accessToken.value;
    }
    const assertion = await this.signAssertion(account);
    const response = await this.fetcher(account.tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`FCM token exchange answered ${response.status}: ${await response.text()}`);
    }
    const { access_token, expires_in } = (await response.json()) as { access_token: string; expires_in: number };
    // Renew a minute early so a token never expires between the check and the send.
    this.accessToken = { value: access_token, expiresAt: Date.now() + (expires_in - 60) * 1000 };
    return access_token;
  }

  private async signAssertion(account: FcmServiceAccount): Promise<string> {
    const iat = Math.floor(Date.now() / 1000);
    const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64url(
      JSON.stringify({ iss: account.clientEmail, scope: SCOPE, aud: account.tokenUri, iat, exp: iat + 3600 }),
    );
    const key = await crypto.subtle.importKey(
      'pkcs8',
      pemToDer(account.privateKey),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const signature = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      key,
      new TextEncoder().encode(`${header}.${claims}`),
    );
    return `${header}.${claims}.${base64url(signature)}`;
  }
}
