import { expect, test } from '@playwright/test';

for (const forced of [true, false]) {
  test(`fiche distribuée ${forced ? 'Vigie : appel au clic uniquement' : 'ordinaire : sans boutons manuels'}`, async ({ page }) => {
    await page.route('**/api/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) }));
    page.on('pageerror', error => { throw error; });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Connexion', exact: true })).toBeVisible();
    await page.evaluate(async (forcedRecall) => {
      const navigationSource = await fetch('/src/hooks/useNavigation.ts').then(response => response.text());
      const routerPath = navigationSource.match(/from ["']([^"']*react-router-dom[^"']*)["']/)?.[1];
      if (!routerPath) throw new Error('Router dependency not found');
      const [{ default: React }, { default: ReactDOM }, { MemoryRouter }, { DialerContext }, { ProspectContext }, { ToastContext }, { default: Header }, { resolveAssignedProspectAction }] = await Promise.all([
        import('/node_modules/.vite/deps/react.js'), import('/node_modules/.vite/deps/react-dom_client.js'),
        import(routerPath),
        import('/src/context/dialerContext/DialerContext.tsx'),
        import('/src/context/prospectContext/ProspectContext.tsx'),
        import('/src/context/toastContext/ToastContext.tsx'),
        import('/src/views/components/prospectInfoHeader/ProspectInfoHeader.tsx'),
        import('/src/utils/scripts/dashboard.ts'),
      ]);
      const { createElement, useState } = React;
      const action = resolveAssignedProspectAction(42, 'auto', null, 7, forcedRecall);
      const noop = async () => {};
      function Probe() {
        const [calls, setCalls] = useState<string[]>([]);
        const [statut, setStatut] = useState('disponible');
        return createElement(MemoryRouter, { initialEntries: [action.url] },
          createElement(DialerContext.Provider, { value: {
            statut, currentCampagneId: 7, depuisLe: new Date(), callDurationFormatted: '00:00',
            hangup: noop, callFromManual: async (phone: string) => { setCalls((current: string[]) => [...current, phone]); setStatut('appel_sortant'); },
          } }, createElement(ProspectContext.Provider, { value: {
            currentProspect: { id_prospect: 42, telephone: '01 23 45 67 89', telephone_contact: '06 12 34 56 78', nom: 'Fixture', type_prospect: 'Entreprise' },
            fullName: 'Fixture Vigie', typeFiche: 'jamais_appele', appels: [], loadAppels: noop,
          } }, createElement(ToastContext.Provider, { value: { showToast: () => {} } },
            createElement('output', { id: 'forced-calls' }, JSON.stringify(calls)),
            createElement('output', { id: 'auto-dial' }, String(action.shouldStartCall)),
            createElement(Header, { currentView: 'qui-est-ce' })))));
      }
      const mount = document.createElement('div'); mount.id = 'vigie-probe'; document.body.append(mount);
      ReactDOM.createRoot(mount).render(createElement(Probe));
    }, forced);
    const probe = page.locator('#vigie-probe');
    await expect(probe.locator('#forced-calls')).toHaveText('[]');
    const callButton = probe.getByTitle('Appeler ce numéro', { exact: true });
    if (!forced) {
      await expect(callButton).toHaveCount(0);
      await expect(probe.locator('#auto-dial')).toHaveText('true');
      return;
    }
    await expect(probe.locator('#auto-dial')).toHaveText('false');
    await expect(callButton).toBeVisible();
    await expect(callButton).toBeEnabled();
    await expect(probe.getByTitle('Appeler le numéro de contact', { exact: true })).toBeVisible();
    await callButton.click();
    await expect(probe.locator('#forced-calls')).toHaveText('["01 23 45 67 89"]');
    await expect(callButton).toBeDisabled();
  });
}
