const origin = import.meta.env.VITE_API_ORIGIN || '';
export const api = (path) => origin + path;
export function imageUrl(path) {
  if (path.startsWith('/api/')) return api(path);
  return path.startsWith('/') ? import.meta.env.BASE_URL + path.slice(1) : path;
}
