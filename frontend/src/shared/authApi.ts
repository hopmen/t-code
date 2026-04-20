export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

type LoginByEmailPayload = {
  email: string;
};

type RefreshPayload = {
  refreshToken: string;
};

type ApiErrorBody = {
  message?: string | string[];
  error?: string;
};

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "/api";

function getErrorMessage(body: ApiErrorBody | null, fallback: string): string {
  if (!body) {
    return fallback;
  }

  if (Array.isArray(body.message) && body.message.length > 0) {
    return body.message.join(", ");
  }

  if (typeof body.message === "string" && body.message.trim().length > 0) {
    return body.message;
  }

  if (typeof body.error === "string" && body.error.trim().length > 0) {
    return body.error;
  }

  return fallback;
}

async function postJson<TResponse, TPayload>(
  path: string,
  payload: TPayload,
): Promise<TResponse> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();
  let responseBody: unknown = null;
  if (responseText) {
    try {
      responseBody = JSON.parse(responseText) as unknown;
    } catch {
      responseBody = null;
    }
  }

  if (!response.ok) {
    const message = getErrorMessage(
      responseBody && typeof responseBody === "object"
        ? (responseBody as ApiErrorBody)
        : null,
      "Ошибка запроса",
    );
    throw new Error(message);
  }

  if (!responseBody || typeof responseBody !== "object") {
    throw new Error("Сервер вернул некорректный ответ");
  }

  return responseBody as TResponse;
}

export async function loginByEmail({
  email,
}: LoginByEmailPayload): Promise<AuthTokens> {
  return postJson<AuthTokens, LoginByEmailPayload>("/auth/login", { email });
}

export async function refreshTokens({
  refreshToken,
}: RefreshPayload): Promise<AuthTokens> {
  return postJson<AuthTokens, RefreshPayload>("/auth/refresh", {
    refreshToken,
  });
}
