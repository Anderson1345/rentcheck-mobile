import { type Href, useRouter } from 'expo-router';

/** Vuelve a la pantalla anterior o, si se llegó por un enlace directo, a `respaldo`. */
export function useVolver(respaldo: Href) {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace(respaldo);
  };
}
