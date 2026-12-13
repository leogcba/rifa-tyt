import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { fetchSiteConfig, type SiteConfig } from '../api/client';

const DEFAULT: SiteConfig = { titulo: 'Rifa TyT', iconoUrl: null, sorteoDuracionSegundos: 3 };

type SiteConfigContextValue = SiteConfig & { reload: () => Promise<void> };

const SiteConfigContext = createContext<SiteConfigContextValue>({
  ...DEFAULT,
  reload: async () => {},
});

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT);

  const reload = useCallback(async () => {
    try {
      setConfig(await fetchSiteConfig());
    } catch {
      setConfig(DEFAULT);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    document.title = config.titulo;
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = config.iconoUrl ?? 'data:,';
  }, [config.titulo, config.iconoUrl]);

  const value = useMemo(
    () => ({ ...config, reload }),
    [config, reload]
  );

  return <SiteConfigContext.Provider value={value}>{children}</SiteConfigContext.Provider>;
}

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}