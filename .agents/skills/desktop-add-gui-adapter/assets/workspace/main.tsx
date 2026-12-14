import '@mantine/core/styles.css';
import { AppShell, Button, Card, Group, MantineProvider, NavLink, SegmentedControl, Stack, Text, Title, useMantineColorScheme } from '@mantine/core';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createRootRoute, createRoute, createRouter, Link, Outlet, RouterProvider, useRouterState } from '@tanstack/react-router';
import { IconHome2, IconSettings2 } from '@tabler/icons-react';
import { invoke } from '@tauri-apps/api/core';
import { message } from '@tauri-apps/plugin-dialog';
import i18next from 'i18next';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initReactI18next, useTranslation } from 'react-i18next';
import { version } from '../package.json';
import { identity } from './identity';
import { restoreLanguage } from './startup-language';
import './style.css';

type AppMetadata = { applicationName: string; version: string; initialized: boolean; productDefinitionRequired: boolean };
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const translations = {
  zh: { home: '首页', settings: '设置', status: '工作区状态', ready: '共享核心已就绪', pending: '待定义产品范围', loading: '正在读取状态', error: '无法读取工作区状态', retry: '重试', dialog: '打开系统对话框', language: '界面语言', theme: '界面主题', light: '浅色', dark: '深色', auto: '跟随系统' },
  en: { home: 'Home', settings: 'Settings', status: 'Workspace status', ready: 'Shared core is ready', pending: 'Product definition is pending', loading: 'Reading workspace status', error: 'Could not read workspace status', retry: 'Retry', dialog: 'Open system dialog', language: 'Language', theme: 'Appearance', light: 'Light', dark: 'Dark', auto: 'System' },
};
await i18next.use(initReactI18next).init({
  resources: { zh: { translation: translations.zh }, en: { translation: translations.en } },
  lng: await restoreLanguage(localStorage.getItem('bifang-language'), invoke),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** 只在进程内缓存由共享核心提供的初始化状态。 */
function useAppMetadata() {
  return useQuery({ queryKey: ['app-metadata'], queryFn: () => invoke<AppMetadata>('get_app_metadata') });
}

/** 主壳层同步原生标题和当前可见导航语义。 */
function Shell() {
  const { t, i18n } = useTranslation();
  const metadata = useAppMetadata();
  const activePath = useRouterState({ select: state => state.location.pathname });
  const title = i18n.language === 'zh' ? identity.nameZh : identity.nameEn;
  const shownVersion = 'v' + (metadata.data?.version ?? version);
  const compact = identity.sidebarMode === 'compact';
  const navigation = [
    { to: '/', label: t('home'), Icon: IconHome2 },
    { to: '/settings', label: t('settings'), Icon: IconSettings2 },
  ] as const;
  useEffect(() => { document.documentElement.lang = i18n.language; document.title = title + ' ' + shownVersion; }, [title, shownVersion, i18n.language]);
  return (
    <AppShell navbar={{ width: compact ? 88 : 224, breakpoint: 0 }} padding="xl">
      <AppShell.Navbar p={compact ? 'xs' : 'md'}>
        <Stack gap="sm" h="100%">
          <div className={compact ? 'brand brand-compact' : 'brand'}>
            {identity.logoPath && <img className="brand-logo" src={identity.logoPath} alt="" width={40} height={40} />}
            <Text size={compact ? 'sm' : undefined} fw={700}>{title}</Text>
            <Text size="xs" c="dimmed">{shownVersion}</Text>
          </div>
          {navigation.map(({ to, label, Icon }) => {
            const icon = <Icon size={16} aria-hidden="true" />;
            const active = activePath === to;
            return (
              <NavLink
                key={to}
                component={Link}
                to={to}
                mt={to === '/settings' ? 'auto' : undefined}
                active={active}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
                leftSection={compact ? undefined : icon}
                label={compact ? <span className="compact-nav-label">{icon}<span>{label}</span></span> : label}
                styles={compact ? { label: { whiteSpace: 'normal' } } : undefined}
              />
            );
          })}
        </Stack>
      </AppShell.Navbar>
      <AppShell.Main><div className="page"><Outlet /></div></AppShell.Main>
    </AppShell>
  );
}

/** 中性首页只显示实际 core 状态。 */
function Home() {
  const { t } = useTranslation();
  const metadata = useAppMetadata();
  return <Stack gap="md">
    <Title order={1}>{t('home')}</Title>
    <Card withBorder padding="lg" radius="md">
      <Stack align="start" gap="sm">
        <Title order={2} size="h4">{t('status')}</Title>
        <Text role="status">{metadata.isPending ? t('loading') : metadata.isError ? t('error') : metadata.data.initialized ? t('ready') : t('error')}</Text>
        {metadata.data?.productDefinitionRequired && <Text size="sm" c="dimmed">{t('pending')}</Text>}
        {metadata.isError && <Button variant="default" onClick={() => void metadata.refetch()}>{t('retry')}</Button>}
      </Stack>
    </Card>
  </Stack>;
}

/** 设置操作通过真实宿主 API 和界面偏好分别处理。 */
function Settings() {
  const { t, i18n } = useTranslation();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const [error, setError] = useState('');
  async function setLanguage(language: string) {
    try {
      await invoke('set_interface_language', { language });
      localStorage.setItem('bifang-language', language);
      await i18n.changeLanguage(language);
      setError('');
    } catch (failure) { setError(String(failure)); }
  }
  return <Stack gap="md">
    <Title order={1}>{t('settings')}</Title>
    <Card withBorder padding="lg" radius="md"><Stack gap="md">
      <Group justify="space-between">
        <Text fw={600}>{t('language')}</Text>
        <SegmentedControl aria-label={t('language')} value={i18n.language} data={[{ label: '中文', value: 'zh' }, { label: 'English', value: 'en' }]} onChange={value => void setLanguage(value)} />
      </Group>
      <Group justify="space-between">
        <Text fw={600}>{t('theme')}</Text>
        <SegmentedControl aria-label={t('theme')} value={colorScheme} data={['light', 'dark', 'auto'].map(value => ({ label: t(value), value }))} onChange={value => setColorScheme(value as 'auto' | 'dark' | 'light')} />
      </Group>
      <Button variant="light" onClick={() => void message(t('ready'), { title: t('status') }).catch(failure => setError(String(failure)))}>{t('dialog')}</Button>
      {error && <Text c="red" role="alert">{error}</Text>}
    </Stack></Card>
  </Stack>;
}

const rootRoute = createRootRoute({ component: Shell });
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: Home });
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings', component: Settings });
const router = createRouter({ routeTree: rootRoute.addChildren([homeRoute, settingsRoute]), defaultPreload: 'intent' });

createRoot(document.getElementById('root')!).render(
  <StrictMode><MantineProvider defaultColorScheme="auto"><QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider></MantineProvider></StrictMode>,
);
