import { useEffect } from 'react';

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · GetContact WebOS` : 'GetContact WebOS';
  }, [title]);
}
