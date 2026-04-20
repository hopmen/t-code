import { getAccessToken } from "./authStorage";

export type Profile = {
  id: number;
  fullName: string;
  birthDate: string;
  about: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
};

export type UpdateProfilePayload = {
  fullName: string;
  birthDate: string;
  about: string;
  email: string;
  phone: string;
};

type ErrorBody = {
  message?: string | string[];
  error?: string;
};

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "/api";
const ASSET_BASE_URL = import.meta.env.VITE_ASSET_BASE_URL ?? "";

function getErrorMessage(body: ErrorBody | null, fallback: string): string {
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

async function parseJsonSafe(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function getAuthHeader(): Record<string, string> {
  const token = getAccessToken();
  if (!token) {
    return {};
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

export function resolveAssetUrl(path: string | null): string | null {
  if (!path) {
    return null;
  }

  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (ASSET_BASE_URL) {
    const trimmedBase = ASSET_BASE_URL.endsWith("/")
      ? ASSET_BASE_URL.slice(0, -1)
      : ASSET_BASE_URL;
    return `${trimmedBase}${normalized}`;
  }

  return `${API_BASE_URL}${normalized}`;
}

export async function getProfile(profileId: number): Promise<Profile> {
  const response = await fetch(`${API_BASE_URL}/profile/${profileId}`, {
    headers: {
      ...getAuthHeader(),
    },
  });

  const body = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        body && typeof body === "object" ? (body as ErrorBody) : null,
        "Не удалось загрузить профиль",
      ),
    );
  }

  if (!body || typeof body !== "object") {
    throw new Error("Сервер вернул некорректный профиль");
  }

  return body as Profile;
}

export async function updateProfile(
  profileId: number,
  payload: UpdateProfilePayload,
): Promise<Profile> {
  const response = await fetch(`${API_BASE_URL}/profile/${profileId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  const body = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        body && typeof body === "object" ? (body as ErrorBody) : null,
        "Не удалось обновить профиль",
      ),
    );
  }

  if (!body || typeof body !== "object") {
    throw new Error("Сервер вернул некорректный профиль");
  }

  return body as Profile;
}

export async function uploadProfileAvatar(
  profileId: number,
  file: File,
): Promise<Profile> {
  const formData = new FormData();
  formData.append("avatar", file);

  const response = await fetch(`${API_BASE_URL}/profile/${profileId}/avatar`, {
    method: "PATCH",
    headers: {
      ...getAuthHeader(),
    },
    body: formData,
  });

  const body = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        body && typeof body === "object" ? (body as ErrorBody) : null,
        "Не удалось обновить аватар",
      ),
    );
  }

  if (!body || typeof body !== "object") {
    throw new Error("Сервер вернул некорректный профиль");
  }

  return body as Profile;
}
