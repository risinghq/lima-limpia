import process from 'node:process';

function mustGetEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function parseCommaSeparatedEnv(key: string, defaultValue: string): string[] {
  const value = process.env[key] || defaultValue;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export interface DatabaseConfig {
  // TLS follows the connection string's sslmode, so a hosted database sets sslmode=require
  // and a database on the same private network needs none.
  url: string;
  maxConnections: number;
  idleTimeoutMs: number;
  connectionTimeoutMs: number;
  statementTimeoutMs: number;
}

export interface AuthConfig {
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
}

export interface EmailConfig {
  resendApiKey: string;
  fromEmail: string;
  fromName: string;
}

export interface ServerConfig {
  port: number;
  corsOrigins: string[];
}

export interface RoutingConfig {
  // An OSRM server built from a road extract. Without one, route proposals answer 503.
  osrmUrl: string | undefined;
  // Sent with every OSRM request, such as the service-token headers of an access proxy.
  osrmHeaders: Record<string, string>;
}

/** A Firebase service account key. FCM delivers to Android and, through the APNs key uploaded
 * to the same Firebase project, to iOS. */
export interface FcmServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  tokenUri: string;
}

export interface PushConfig {
  // Without a service account, tokens are still stored and no alert is sent.
  serviceAccount: FcmServiceAccount | undefined;
  fcmUrl: string;
}

export interface Config {
  database: DatabaseConfig;
  auth: AuthConfig;
  email: EmailConfig;
  server: ServerConfig;
  routing: RoutingConfig;
  push: PushConfig;
  nodeEnv: string;
}

function parseHeaders(name: string, raw: string | undefined): Record<string, string> {
  if (!raw) {
    return {};
  }
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError(`${name} must be a JSON object of header names to values`);
  }
  for (const [header, value] of Object.entries(parsed)) {
    if (typeof value !== 'string') {
      throw new TypeError(`${name} header ${header} must be a string`);
    }
  }
  return parsed as Record<string, string>;
}

function parseServiceAccount(raw: string | undefined): FcmServiceAccount | undefined {
  if (!raw) {
    return undefined;
  }
  const key = JSON.parse(raw) as Record<string, unknown>;
  const field = (name: string): string => {
    const value = key[name];
    if (typeof value !== 'string' || !value) {
      throw new Error(`FCM_SERVICE_ACCOUNT is missing ${name}`);
    }
    return value;
  };
  return {
    projectId: field('project_id'),
    clientEmail: field('client_email'),
    privateKey: field('private_key'),
    tokenUri: field('token_uri'),
  };
}

export function loadConfig(): Config {
  return {
    database: {
      url: mustGetEnv('DATABASE_URL'),
      maxConnections: 20,
      idleTimeoutMs: 30_000,
      connectionTimeoutMs: 2000,
      statementTimeoutMs: Number.parseInt(process.env.DB_STATEMENT_TIMEOUT_MS || '10000', 10),
    },
    auth: {
      secret: mustGetEnv('BETTER_AUTH_SECRET'),
      baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:4000',
      trustedOrigins: parseCommaSeparatedEnv('TRUSTED_ORIGINS', 'http://localhost:3000,http://localhost:4000'),
    },
    email: {
      resendApiKey: mustGetEnv('RESEND_API_KEY'),
      fromEmail: process.env.EMAIL_FROM || 'onboarding@resend.dev',
      fromName: process.env.EMAIL_FROM_NAME || 'Lima Limpia',
    },
    server: {
      port: Number.parseInt(process.env.PORT || '4000', 10),
      corsOrigins: parseCommaSeparatedEnv('CORS_ORIGINS', 'http://localhost:3000,http://localhost:4000'),
    },
    routing: {
      osrmUrl: process.env.OSRM_URL || undefined,
      osrmHeaders: parseHeaders('OSRM_HEADERS', process.env.OSRM_HEADERS),
    },
    push: {
      serviceAccount: parseServiceAccount(process.env.FCM_SERVICE_ACCOUNT),
      fcmUrl: process.env.FCM_URL || 'https://fcm.googleapis.com',
    },
    nodeEnv: process.env.NODE_ENV || 'development',
  };
}
