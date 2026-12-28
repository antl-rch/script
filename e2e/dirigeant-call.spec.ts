import { expect, test } from '@playwright/test';

test('Dirigeant Vigie, sources et rendez-vous personnel', async ({ page }) => {
  await page.route('**/api/**', (route) =>
    route.fulfill({ json: { success: true, data: [] } }),
  );
  await page.route('**/api/csrf-token', (route) =>
    route.fulfill({ json: { success: true, csrfToken: 'test' } }),
  );
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Connexion', exact: true }),
  ).toBeVisible();
  await page.evaluate(async () => {
    const [
      { default: React },
      { default: ReactDOM },
      { DialerContext },
      { CampaignContext },
      { DirigeantCall },
    ] = await Promise.all([
      import('/node_modules/.vite/deps/react.js'),
      import('/node_modules/.vite/deps/react-dom_client.js'),
      import('/src/context/dialerContext/DialerContext.tsx'),
      import('/src/context/campaignContext/CampaignContext.tsx'),
      import('/src/views/components/dirigeantCall/DirigeantCall.tsx'),
    ]);
    const h = React.createElement;
    const box = document.createElement('div');
    document.body.replaceChildren(box);
    const fiche = {
      nom_complet: 'Test Direction',
      nom_campagne: 'Entreprise test B2B',
      type_campagne: 'lead_b2b',
      id_campagne_assignee: 20,
      id_lien: 3,
      telephone: '0500000000',
      source_telephone: 'standard',
      est_rappel_force: true,
      notes:
        'Dirigeant | Sources : https://example.org/a | https://example.org/b',
      ca_cumule_entreprises: '9000000',
      historique: [],
      entreprises: [
        {
          id_lien: 3,
          active: true,
          raison_sociale: 'Entreprise test',
          siren: '000000000',
          ca_dernier: '9000000',
        },
      ],
    };
    function Demo() {
      const [called, setCalled] = React.useState(false);
      const [saved, setSaved] = React.useState(false);
      const [available, setAvailable] = React.useState(false);
      return h(
        CampaignContext.Provider,
        {
          value: {
            currentCampaign: {
              id_campagne: 20,
              bon_commande_config: {
                lead_booking: { weekly_slots: { 2: ['10:00'] } },
              },
            },
          },
        },
        h(
          DialerContext.Provider,
          {
            value: {
              call: () => setCalled(true),
              clearProchainProspect: () => {
                setSaved(true);
              },
              changerStatut: async () => {
                setAvailable(true);
              },
              statut: called ? 'pause_apres_appel' : 'disponible',
              currentAppelId: called ? 123 : null,
            },
          },
          h('div', { 'data-saved': saved, 'data-available': available }, h(DirigeantCall, { fiche })),
        ),
      );
    }
    ReactDOM.createRoot(box).render(h(Demo));
  });
  await expect(page.getByRole('link', { name: 'Source 2' })).toHaveAttribute(
    'href',
    'https://example.org/b',
  );
  await expect(page.getByText(/Standard de Entreprise test/)).toBeVisible();
  await page.getByRole('button', { name: 'Appeler' }).click();
  await page.getByLabel('Résultat').selectOption('rendez_vous_pris');
  await expect(page.getByLabel('Entreprise du lead')).toHaveCount(0);
  await expect(page.getByText('Rendez-vous avec Test Direction')).toBeVisible();
  await page.getByLabel('Date', { exact: true }).fill('2027-01-05');
  await page
    .getByLabel('Heure de Paris')
    .selectOption('10:00', { timeout: 5000 });
  await expect(
    page.getByRole('button', { name: 'Enregistrer et continuer' }),
  ).toBeEnabled();
  const saved = page.waitForRequest(
    (request) =>
      request.url().endsWith('/appels/123/terminer') &&
      request.method() === 'PATCH',
  );
  await page.getByRole('button', { name: 'Enregistrer et continuer' }).click();
  const payload = (await saved).postDataJSON();
  expect(payload.rendez_vous).toEqual({
    date_rdv: '2027-01-05',
    heure_rdv: '10:00',
  });
  expect(payload).toMatchObject({
    statut_appel: 'rendez_vous_pris',
    rendez_vous: { date_rdv: '2027-01-05', heure_rdv: '10:00' },
  });
  await expect(
    page.locator('[data-saved=true][data-available=true]'),
  ).toHaveCount(1);
});
