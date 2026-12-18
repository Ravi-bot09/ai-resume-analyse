import { useQuery, useMutation } from '@tanstack/react-query';
import api from './api';
import { queryClient } from './queryClient';

export function useData<T>(path: string) {
  return useQuery({
    queryKey: [path],
    enabled: !!path,
    queryFn: async ({ signal }) => (await api.get<{ data: T }>(path, { signal })).data.data,
  });
}
export function useAction<T = void>(onSuccess?: (data: T) => void) {
  return useMutation({
    mutationFn: async ({
      url,
      body,
      method = 'post',
    }: {
      url: string;
      body?: unknown;
      method?: 'delete' | 'patch' | 'put' | 'post';
    }) => (await api.request<{ data: T }>({ url, method, data: body })).data.data,
    onSuccess: (data, { url }) => {
      onSuccess?.(data);
      const resource = '/' + url.split('/')[1];
      void queryClient.invalidateQueries({
        predicate: (q) =>
          q.queryKey[0] === resource ||
          (resource === '/rag' && String(q.queryKey[0]).startsWith('/rag/')) ||
          (typeof q.queryKey[0] === 'string' && url.startsWith(q.queryKey[0] + '/')),
      });
    },
  });
}
export function useConfig() {
  return useData<{
    googleEnabled: boolean;
    emailEnabled: boolean;
    aiPolicy: 'off' | 'synthetic' | 'approved';
  }>('/auth/config');
}
export function formValues(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form)) as Record<string, string>;
}
export type { IATSAnalysis as Analysis } from 'shared';
export function date(s: string) {
  return new Date(s).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
