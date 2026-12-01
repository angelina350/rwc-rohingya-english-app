import type { Category, VerificationStatus, Word, WordEntryType } from './types';

const REQUEST_TIMEOUT_MS = 10_000;
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL;
const API_BASE_URL = configuredApiUrl?.trim().replace(/\/+$/, '');

export class BackendRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'BackendRequestError';
  }
}

function getApiBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new BackendRequestError(
      'Backend URL is not configured. Set EXPO_PUBLIC_API_URL in app/.env.local and restart Expo.',
    );
  }
  return API_BASE_URL;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new BackendRequestError(`Backend response is missing a valid ${field}.`);
  }
  return value;
}

function optionalString(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new BackendRequestError(`Backend response has an invalid ${field}.`);
  }
  return value;
}

async function getJson(path: string): Promise<unknown> {
  const baseUrl = getApiBaseUrl();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  let responseText: string;

  try {
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      responseText = await response.text();
    } catch (error) {
      if (controller.signal.aborted) {
        throw new BackendRequestError(
          `The request to ${path} timed out. Check that the backend is running and try again.`,
        );
      }

      const reason = error instanceof Error ? ` ${error.message}` : '';
      throw new BackendRequestError(
        `Could not connect to the backend at ${baseUrl}.${reason} Check the URL and network connection.`,
      );
    }
  } finally {
    clearTimeout(timeoutId);
  }

  let body: unknown = null;
  if (responseText.length > 0) {
    try {
      body = JSON.parse(responseText);
    } catch {
      if (response.ok) {
        throw new BackendRequestError(
          `The backend returned invalid JSON for ${path}.`,
          response.status,
        );
      }
    }
  }

  if (!response.ok) {
    const detail = isRecord(body) && typeof body.detail === 'string' ? body.detail : null;
    throw new BackendRequestError(
      detail ?? `The backend request failed with HTTP ${response.status}.`,
      response.status,
    );
  }

  if (body === null) {
    throw new BackendRequestError(`The backend returned an empty response for ${path}.`);
  }

  return body;
}

function mapCategory(value: unknown): Category {
  if (!isRecord(value)) {
    throw new BackendRequestError('The backend returned an invalid category.');
  }

  const description = optionalString(value.description, 'category description');
  return {
    id: requiredString(value.id, 'category id'),
    name: requiredString(value.name, 'category name'),
    description: description ?? '',
  };
}

function mapVerification(value: unknown): VerificationStatus {
  if (value === undefined || value === null) return 'unvalidated';
  if (typeof value !== 'string') {
    throw new BackendRequestError('The backend returned an invalid verification status.');
  }
  if (value === 'verified') return 'verified';
  if (value === 'unvalidated') return 'unvalidated';
  return 'pending_review';
}

function absoluteMediaUrl(value: unknown, baseUrl: string, field: string): string | null {
  const url = optionalString(value, field);
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
}

function firstMediaUrl(value: unknown, field: string): unknown {
  if (!Array.isArray(value) || value.length === 0) return null;
  const first = value[0];
  if (!isRecord(first)) {
    throw new BackendRequestError(`The backend returned invalid ${field} media.`);
  }
  return first.url;
}

function mapWord(value: unknown, baseUrl: string): Word {
  if (!isRecord(value)) {
    throw new BackendRequestError('The backend returned an invalid word.');
  }

  const nestedEnglish = isRecord(value.english) ? value.english : null;
  const english = requiredString(
    typeof value.english === 'string' ? value.english : nestedEnglish?.term,
    'word English text',
  );
  const nestedCategory = isRecord(value.category) ? value.category : null;
  const categoryId = requiredString(
    typeof value.category_id === 'string' ? value.category_id : nestedCategory?.id,
    'word category id',
  );

  const nestedRohingya = isRecord(value.rohingya) ? value.rohingya : null;
  const rohingyaText = optionalString(
    typeof value.rohingya === 'string' ? value.rohingya : nestedRohingya?.text,
    'Rohingya text',
  );
  const preferredScript = nestedRohingya?.preferred_script;
  const media = isRecord(value.media) ? value.media : null;
  const imageUrl = absoluteMediaUrl(
    value.image_url ?? (media ? firstMediaUrl(media.images, 'image') : null),
    baseUrl,
    'image URL',
  );
  const audioUrl = absoluteMediaUrl(
    value.audio_url ?? (media ? firstMediaUrl(media.audio, 'audio') : null),
    baseUrl,
    'audio URL',
  );
  const verification = isRecord(value.verification)
    ? value.verification.status
    : value.verification_status;
  const entryType: WordEntryType | undefined =
    value.type === 'word' || value.type === 'phrase' ? value.type : undefined;

  return {
    id: requiredString(value.id, 'word id'),
    categoryId,
    english,
    entryType,
    rohingyalish: preferredScript === 'rohg' ? null : rohingyaText,
    rohingya: preferredScript === 'rohg' ? rohingyaText : null,
    imageUrl,
    audioUrl,
    verification: mapVerification(verification),
  };
}

function parseWordPage(
  value: unknown,
  baseUrl: string,
): {
  words: Word[];
  nextOffset: number | null;
} {
  if (!isRecord(value) || !Array.isArray(value.words) || !isRecord(value.pagination)) {
    throw new BackendRequestError('The backend returned an invalid words page.');
  }

  const nextOffset = value.pagination.next_offset;
  if (
    nextOffset !== null &&
    (typeof nextOffset !== 'number' || !Number.isInteger(nextOffset) || nextOffset < 0)
  ) {
    throw new BackendRequestError('The backend returned an invalid pagination offset.');
  }

  return {
    words: value.words.map((word) => mapWord(word, baseUrl)),
    nextOffset,
  };
}

async function getCategories(): Promise<Category[]> {
  const response = await getJson('/api/categories');
  if (!isRecord(response) || !Array.isArray(response.categories)) {
    throw new BackendRequestError('The backend returned an invalid categories response.');
  }
  return response.categories.map(mapCategory);
}

async function getWords(opts: { categoryId?: string; query?: string } = {}): Promise<Word[]> {
  const baseUrl = getApiBaseUrl();
  const params = new URLSearchParams({ limit: '100', offset: '0' });
  if (opts.categoryId !== undefined) params.set('category', opts.categoryId);
  const query = opts.query?.trim();
  if (query) params.set('q', query);

  const words: Word[] = [];
  let offset = 0;

  while (true) {
    params.set('offset', String(offset));
    const page = parseWordPage(await getJson(`/api/words?${params.toString()}`), baseUrl);
    words.push(...page.words);

    if (page.nextOffset === null) return words;
    if (page.nextOffset <= offset) {
      throw new BackendRequestError('The backend returned invalid pagination.');
    }
    offset = page.nextOffset;
  }
}

async function getWord(id: string): Promise<Word> {
  const baseUrl = getApiBaseUrl();
  const response = await getJson(`/api/words/${encodeURIComponent(id)}?script=latn`);
  return mapWord(response, baseUrl);
}

export const learnApi = {
  getCategories,
  getWords,
  getWord,
};
