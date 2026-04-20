import { type AuthTokens } from "./authApi";

const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";

type RawAccessTokenPayload = {
  sub: number | string;
  email?: string;
};

type AccessTokenPayload = {
  sub: number;
  email?: string;
};

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function saveTokens(tokens: AuthTokens): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

function decodeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);

  try {
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return binary;
  }
}

export function getUserFromAccessToken(
  accessToken: string | null,
): AccessTokenPayload | null {
  if (!accessToken) {
    return null;
  }

  try {
    const parts = accessToken.split(".");
    if (parts.length < 2) {
      return null;
    }

    const payload = JSON.parse(
      decodeBase64Url(parts[1]),
    ) as RawAccessTokenPayload;
    if (!payload?.sub) {
      return null;
    }

    const normalizedSub =
      typeof payload.sub === "string" ? Number(payload.sub) : payload.sub;
    if (!Number.isFinite(normalizedSub)) {
      return null;
    }

    return {
      ...payload,
      sub: normalizedSub,
    };
  } catch {
    return null;
  }
}
