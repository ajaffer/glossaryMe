import { defineConfig } from 'wxt'

// WXT builds both Chrome (MV3, service worker) and Firefox (event page) from one source. The `sidepanel`
// entrypoint becomes `side_panel` on Chrome and `sidebar_action` on Firefox automatically.
export default defineConfig({
  srcDir: 'src',
  // Static assets (icons) live under src/; WXT resolves publicDir from the project root, not srcDir.
  publicDir: 'src/public',
  modules: ['@wxt-dev/module-react'],
  // Plain per-browser folders (.output/chrome, .output/firefox) so a tester can't mistakenly load the
  // Chrome (MV3 service_worker) build into Firefox, which needs the MV2 background.scripts manifest.
  outDirTemplate: '{{browser}}',
  manifest: ({ browser }) => ({
    name: 'GlossaryMe',
    description:
      'Capture technical web pages and build a personal, searchable glossary with Anthropic, OpenAI, or local Ollama.',
    permissions: [
      'activeTab',
      'scripting',
      'storage',
      'tabs',
      'contextMenus',
      // sidePanel is a Chrome-only permission; Firefox uses sidebar_action (no permission needed).
      ...(browser === 'firefox' ? [] : ['sidePanel']),
    ],
    host_permissions: [
      'https://api.anthropic.com/*',
      'https://api.openai.com/*',
      'http://localhost/*',
      'http://127.0.0.1/*',
    ],
    icons: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
    ...(browser === 'firefox'
      ? { browser_specific_settings: { gecko: { id: 'glossaryme@local.dev', strict_min_version: '115.0' } } }
      : {}),
  }),
})
