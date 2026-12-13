import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  ChatAction,
  CourseOverviewData,
  GradedItem,
  StudentDetail,
  StudentListItem,
} from '../types';
import { readCache, writeCache } from './storage';

export function getDefaultApiBaseUrl(): string {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== '127.0.0.1' && host !== 'localhost') {
      return `http://${host}:4000`;
    }
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }
  return 'http://localhost:4000';
}

let currentApiBaseUrl = getDefaultApiBaseUrl();

export function getApiBaseUrl(): string {
  return currentApiBaseUrl;
}

export function setApiBaseUrl(url: string) {
  currentApiBaseUrl = url.replace(/\/+$/, '');
}

export interface ApiResult<T> {
  data: T | null;
  fromCache: boolean;
  savedAt: string | null;
  error: string | null;
  retried: number;
}

export interface StudentsPagePayload {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  items: GradedItem[];
  students: StudentListItem[];
}

async function fetchJsonWithTimeout<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 7000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${currentApiBaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        if (body?.message) msg = body.message;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(msg);
    }
    return (await res.json()) as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out (slow connection)');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function getWithCacheAndRetry<T>(
  path: string,
  cacheKey: string,
  opts: { retries?: number; timeoutMs?: number } = {}
): Promise<ApiResult<T>> {
  const retries = opts.retries ?? 1;
  const timeoutMs = opts.timeoutMs ?? 6500;
  let lastError = 'Network error';
  let attempts = 0;

  for (let i = 0; i <= retries; i += 1) {
    attempts = i;
    try {
      const data = await fetchJsonWithTimeout<T>(path, { method: 'GET' }, timeoutMs);
      const savedAt = await writeCache(cacheKey, data);
      return {
        data,
        fromCache: false,
        savedAt,
        error: null,
        retried: i,
      };
    } catch (err: any) {
      lastError = err?.message || 'Request failed';
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 350 * (i + 1)));
      }
    }
  }

  const cached = await readCache<T>(cacheKey);
  if (cached) {
    return {
      data: cached.data,
      fromCache: true,
      savedAt: cached.savedAt,
      error: lastError,
      retried: attempts,
    };
  }

  return {
    data: null,
    fromCache: false,
    savedAt: null,
    error: lastError,
    retried: attempts,
  };
}

export function fetchCourseOverview(): Promise<ApiResult<CourseOverviewData>> {
  return getWithCacheAndRetry<CourseOverviewData>('/api/overview', 'overview', {
    retries: 1,
    timeoutMs: 6500,
  });
}

export function fetchStudentsPage(page: number): Promise<ApiResult<StudentsPagePayload>> {
  return getWithCacheAndRetry<StudentsPagePayload>(
    `/api/students?page=${page}`,
    `students_page_${page}`,
    { retries: 1, timeoutMs: 6500 }
  );
}

export function fetchStudentDetail(studentId: string): Promise<ApiResult<{ student: StudentDetail }>> {
  // Endpoint takes ~5 seconds on the server, so allow a 10s timeout
  return getWithCacheAndRetry<{ student: StudentDetail }>(
    `/api/students/${studentId}`,
    `student_detail_${studentId}`,
    { retries: 0, timeoutMs: 10500 }
  );
}

export async function fetchServerHealth(): Promise<{
  ok: boolean;
  failureMode: 'normal' | 'high';
  effectiveFailureRate: number;
  geminiConfigured: boolean;
  stats: { requestCount: number; simulatedFailures: number };
}> {
  return fetchJsonWithTimeout('/api/health', { method: 'GET' }, 4000);
}

export async function toggleServerFailureMode(
  mode: 'normal' | 'high'
): Promise<{ failureMode: 'normal' | 'high'; effectiveFailureRate: number }> {
  return fetchJsonWithTimeout(
    '/api/debug/failure-mode',
    {
      method: 'POST',
      body: JSON.stringify({ mode }),
    },
    4000
  );
}

export async function askClassApi(
  message: string,
  history: Array<{ role: 'user' | 'model'; text: string }>
): Promise<{
  reply: string;
  actions: ChatAction[];
  toolsUsed: string[];
  configured: boolean;
}> {
  return fetchJsonWithTimeout(
    '/api/chat',
    {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    },
    22000
  );
}
