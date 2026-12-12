import type { ThemeConfig } from 'antd';
import { theme } from 'antd';

/** UI: Ant Design, solo tema claro (sin dark mode). */
export const appTheme: ThemeConfig = {
  algorithm: theme.defaultAlgorithm,
  token: {
    colorPrimary: '#1565c0',
    borderRadius: 8,
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  components: {
    Layout: {
      headerBg: '#ffffff',
      bodyBg: '#f5f5f5',
      footerBg: '#ffffff',
    },
  },
};