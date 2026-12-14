import { useQuery } from '@tanstack/react-query';
import { api, type PageResult } from './api';
import type { ContentRecord, ResourceName } from '../../shared/src/contracts';
export function useContent(kind: ResourceName, query = '', admin = false) {
  return useQuery({
    queryKey: ['content', kind, query, admin],
    queryFn: () =>
      api<PageResult<ContentRecord>>(
        (admin ? '/admin' : '') + '/content/' + kind + (query ? '?' + query : ''),
      ),
  });
}
export function useRecord(kind: ResourceName, slug: string, admin = false) {
  return useQuery({
    queryKey: ['record', kind, slug, admin],
    queryFn: () => api<ContentRecord>((admin ? '/admin' : '') + '/content/' + kind + '/' + slug),
    enabled: !!slug,
  });
}
