import { getAccessToken } from "./authStorage";
import { resolveAssetUrl } from "./profileApi";

type ApiErrorBody = {
  message?: string | string[];
  error?: string;
};

type BackendProfile = {
  id: number;
  fullName: string;
  avatarUrl: string | null;
};

type BackendPostFile = {
  id: number;
  fileUrl: string;
};

type BackendPost = {
  id: number;
  text: string;
  publishedAt: string;
  profile: BackendProfile;
  postFiles: BackendPostFile[];
};

type GetPostsResponse = {
  data: BackendPost[];
  total: number;
};

export type FeedPost = {
  id: number;
  text: string;
  createdAt: string;
  authorName: string;
  authorAvatar: string | null;
  images: Array<{
    id: number;
    url: string;
  }>;
};

export type CreatePostPayload = {
  text: string;
  files?: File[];
};

export type UpdatePostPayload = {
  text: string;
  publishedAt?: string;
};

export type PostsSortOrder = "asc" | "desc";

type GetPostsQuery = {
  profileId: number;
  text?: string;
  sortByDate?: PostsSortOrder;
  limit?: number;
  offset?: number;
};

export type FeedPostsPage = {
  data: FeedPost[];
  total: number;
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

function getAuthHeader(): Record<string, string> {
  const token = getAccessToken();
  if (!token) {
    return {};
  }

  return {
    Authorization: `Bearer ${token}`,
  };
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

function mapPost(post: BackendPost): FeedPost {
  return {
    id: post.id,
    text: post.text,
    createdAt: post.publishedAt,
    authorName: post.profile?.fullName ?? "Пользователь",
    authorAvatar: post.profile?.avatarUrl
      ? resolveAssetUrl(post.profile.avatarUrl)
      : null,
    images: (post.postFiles ?? [])
      .map((file) => ({
        id: file.id,
        url: resolveAssetUrl(file.fileUrl),
      }))
      .filter((file): file is { id: number; url: string } => Boolean(file.url)),
  };
}

export async function getPosts(query: GetPostsQuery): Promise<FeedPostsPage> {
  const params = new URLSearchParams({
    profileId: String(query.profileId),
    limit: String(query.limit ?? 20),
    offset: String(query.offset ?? 0),
    sortByDate: query.sortByDate ?? "desc",
  });

  if (query.text) {
    params.set("text", query.text);
  }

  const response = await fetch(`${API_BASE_URL}/posts?${params.toString()}`, {
    headers: {
      ...getAuthHeader(),
    },
  });

  const responseBody = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        responseBody && typeof responseBody === "object"
          ? (responseBody as ApiErrorBody)
          : null,
        "Не удалось загрузить посты",
      ),
    );
  }

  if (!responseBody || typeof responseBody !== "object") {
    throw new Error("Сервер вернул некорректный список постов");
  }

  const body = responseBody as GetPostsResponse;

  return {
    data: (body.data ?? []).map(mapPost),
    total: body.total ?? 0,
  };
}

export async function deletePost(postId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/posts/${postId}`, {
    method: "DELETE",
    headers: {
      ...getAuthHeader(),
    },
  });

  const responseBody = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        responseBody && typeof responseBody === "object"
          ? (responseBody as ApiErrorBody)
          : null,
        "Не удалось удалить пост",
      ),
    );
  }
}

export async function createPost(
  payload: CreatePostPayload,
): Promise<FeedPost> {
  const formData = new FormData();
  formData.append("text", payload.text);
  formData.append("publishedAt", new Date().toISOString());

  for (const file of payload.files ?? []) {
    formData.append("files", file);
  }

  const response = await fetch(`${API_BASE_URL}/posts`, {
    method: "POST",
    headers: {
      ...getAuthHeader(),
    },
    body: formData,
  });

  const responseBody = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        responseBody && typeof responseBody === "object"
          ? (responseBody as ApiErrorBody)
          : null,
        "Не удалось создать пост",
      ),
    );
  }

  if (!responseBody || typeof responseBody !== "object") {
    throw new Error("Сервер вернул некорректный пост");
  }

  return mapPost(responseBody as BackendPost);
}

export async function updatePost(
  postId: number,
  payload: UpdatePostPayload,
): Promise<FeedPost> {
  const response = await fetch(`${API_BASE_URL}/posts/${postId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  const responseBody = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        responseBody && typeof responseBody === "object"
          ? (responseBody as ApiErrorBody)
          : null,
        "Не удалось обновить пост",
      ),
    );
  }

  if (!responseBody || typeof responseBody !== "object") {
    throw new Error("Сервер вернул некорректный пост");
  }

  return mapPost(responseBody as BackendPost);
}

export async function addPostFiles(
  postId: number,
  files: File[],
): Promise<FeedPost> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const response = await fetch(`${API_BASE_URL}/posts/${postId}/files`, {
    method: "PATCH",
    headers: {
      ...getAuthHeader(),
    },
    body: formData,
  });

  const responseBody = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        responseBody && typeof responseBody === "object"
          ? (responseBody as ApiErrorBody)
          : null,
        "Не удалось добавить изображения к посту",
      ),
    );
  }

  if (!responseBody || typeof responseBody !== "object") {
    throw new Error("Сервер вернул некорректный пост");
  }

  return mapPost(responseBody as BackendPost);
}

export async function deletePostFile(
  postId: number,
  fileId: number,
): Promise<FeedPost> {
  const response = await fetch(
    `${API_BASE_URL}/posts/${postId}/files/${fileId}`,
    {
      method: "DELETE",
      headers: {
        ...getAuthHeader(),
      },
    },
  );

  const responseBody = await parseJsonSafe(response);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        responseBody && typeof responseBody === "object"
          ? (responseBody as ApiErrorBody)
          : null,
        "Не удалось удалить изображение поста",
      ),
    );
  }

  if (!responseBody || typeof responseBody !== "object") {
    throw new Error("Сервер вернул некорректный пост");
  }

  return mapPost(responseBody as BackendPost);
}
