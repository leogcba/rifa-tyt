import type { ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import esES from 'antd/locale/es_ES';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { appTheme } from './theme';

type Props = {
  children: ReactNode;
};

export function AppProviders({ children }: Props) {
  return (
    <ConfigProvider locale={esES} theme={appTheme}>
      <SiteConfigProvider>{children}</SiteConfigProvider>
    </ConfigProvider>
  );
}