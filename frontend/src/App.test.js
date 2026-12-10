import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

let originalIntersectionObserver;

const publishedOffer = {
  id: 21,
  sku: 'EMAIL-TEAM',
  family: { code: 'email', name_fr: 'E-mail professionnel', name_en: 'Professional email' },
  name_fr: 'Pack Équipe',
  name_en: 'Team pack',
  description_fr: 'Une offre publiée par le catalogue.',
  description_en: 'A catalogue offer.',
  current_version: {
    id: 42,
    version: 1,
    currency: 'XAF',
    billing_term: 'annual',
    setup_fee: '0',
    price: '25000',
    renewal_price: '20000',
    tax_included: true,
    entitlements: { mailboxes: 5, storage_mb: 10240 },
  },
};

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  window.sessionStorage.clear();
  global.fetch = jest.fn();
});

afterEach(() => {
  if (originalIntersectionObserver) {
    window.IntersectionObserver = originalIntersectionObserver;
    originalIntersectionObserver = undefined;
  } else {
    delete window.IntersectionObserver;
  }
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('opens public category offers without requiring sign-in', async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => [publishedOffer],
  });
  render(<App />);

  expect(screen.getByRole('heading', { name: /votre entreprise avance/i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Contact us on WhatsApp' }))
    .toHaveAttribute('href', 'https://wa.me/18329976205');
  expect(screen.getByRole('link', { name: 'wecare@professionalmail.cm' }))
    .toHaveAttribute('href', 'mailto:wecare@professionalmail.cm');

  fireEvent.click(screen.getByRole('button', { name: 'Choisir mon offre email' }));

  expect(await screen.findByRole('heading', { name: /votre nom inspire confiance/i }))
    .toBeInTheDocument();
  expect(screen.getByText('Une adresse comme contact@example.com aide vos clients à reconnaître votre entreprise à chaque échange. Choisissez le nombre de boîtes et la capacité dont vous avez besoin, puis associez votre domaine.'))
    .toBeInTheDocument();
  expect(screen.getByText('Vous travaillez seul ? Commencez avec une offre personnelle et un espace clairement défini.'))
    .toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Pack Équipe' })).toBeInTheDocument();
  expect(
    screen.getByText((_, element) => element.textContent.replace(/\u202f/g, ' ') === '25 000 XAF'),
  ).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/catalogue/products/?family=email',
    expect.objectContaining({ headers: { Accept: 'application/json' } }),
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /se connecter pour continuer/i })).toBeInTheDocument();
});

test('reveals homepage sections and service cards as they enter the viewport', () => {
  const observedElements = [];
  const unobserve = jest.fn();
  originalIntersectionObserver = window.IntersectionObserver;
  const observerSpy = jest.fn((callback) => ({
      observe: (element) => observedElements.push({ element, callback }),
      unobserve,
      disconnect: jest.fn(),
    }));
  window.IntersectionObserver = observerSpy;

  render(<App />);

  const solutionCard = screen.getByRole('heading', { name: 'E-mail professionnel' })
    .closest('.solution-card');
  expect(solutionCard).toHaveClass('scroll-reveal');
  expect(solutionCard).not.toHaveClass('scroll-reveal-visible');

  const observation = observedElements.find(({ element }) => element === solutionCard);
  act(() => {
    observation.callback(
      [{ isIntersecting: true, target: solutionCard }],
      { unobserve: jest.fn() },
    );
  });

  expect(solutionCard).toHaveClass('scroll-reveal-visible');
  expect(unobserve).not.toHaveBeenCalled();

  act(() => {
    observation.callback(
      [{ isIntersecting: false, target: solutionCard }],
      { unobserve },
    );
  });
  expect(solutionCard).not.toHaveClass('scroll-reveal-visible');

  act(() => {
    observation.callback(
      [{ isIntersecting: true, target: solutionCard }],
      { unobserve },
    );
  });
  expect(solutionCard).toHaveClass('scroll-reveal-visible');
  expect(observerSpy).toHaveBeenCalledWith(
    expect.any(Function),
    { threshold: 0.12, rootMargin: '0px 0px -36px 0px' },
  );
});

test('shows the staff dashboard and its live chart data', async () => {
  window.history.replaceState({}, '', '/fr/dashboard');
  window.sessionStorage.setItem('professionalmail.authToken', 'admin-token');
  global.fetch.mockImplementation((url) => {
    if (url === '/api/accounts/me/') {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          id: 1,
          email: 'admin@example.com',
          first_name: 'Admin',
          is_staff: true,
        }),
      });
    }
    if (url === '/api/accounts/admin/dashboard/') {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          users: {
            total: 3,
            new_this_month: 1,
            monthly: [
              { month: '2026-06', label: 'Jun', count: 0 },
              { month: '2026-07', label: 'Jul', count: 0 },
              { month: '2026-08', label: 'Aug', count: 1 },
              { month: '2026-09', label: 'Sep', count: 0 },
              { month: '2026-10', label: 'Oct', count: 1 },
              { month: '2026-11', label: 'Nov', count: 1 },
            ],
            recent: [],
          },
          organizations: 2,
          catalogue: {
            families: 1,
            products: 2,
            published_products: 1,
            draft_products: 1,
            approved_versions: 1,
          },
          payments: { available: false },
          subscriptions: { available: false },
        }),
      });
    }
    if (url === '/api/catalogue/admin/families/' || url === '/api/catalogue/admin/products/') {
      return Promise.resolve({ ok: true, json: async () => [] });
    }
    if (url === '/api/catalogue/products/?family=email') {
      return Promise.resolve({ ok: true, json: async () => [] });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });

  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Tableau de bord admin' }))
    .toBeInTheDocument();
  const dashboardLink = screen.getByRole('link', { name: 'Tableau de bord' });
  expect(dashboardLink).toHaveAttribute('aria-current', 'page');
  expect(screen.getByText('Paiements & abonnements')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Nouveaux utilisateurs par mois' })).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/accounts/admin/dashboard/',
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Token admin-token' }) }),
  );

  fireEvent.click(screen.getByRole('link', { name: 'Nos solutions' }));
  expect(window.location.pathname).toBe('/fr/');
  expect(window.location.hash).toBe('#solutions');
  expect(screen.getAllByRole('link', { name: 'Nos solutions' })[0])
    .toHaveAttribute('aria-current', 'page');

  fireEvent.click(screen.getByRole('button', { name: 'Afficher les solutions' }));
  expect(screen.getByRole('button', { name: 'Afficher les solutions' }))
    .toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('link', { name: 'E-mail professionnel' }))
    .toHaveAttribute('href', '/fr/offers/email');
  expect(screen.getByRole('link', { name: 'Nom de domaine' }))
    .toHaveAttribute('href', '/fr/offers/domain');
  expect(screen.getByRole('link', { name: 'Business Space' }))
    .toHaveAttribute('href', '/fr/offers/business-space');
  expect(screen.getByRole('link', { name: 'Hébergement & VPS' }))
    .toHaveAttribute('href', '/fr/offers/hosting-vps');
  expect(screen.getByRole('link', { name: 'Création de site web' }))
    .toHaveAttribute('href', '/fr/offers/websites');
  expect(screen.getByRole('link', { name: 'Migration & protection' }))
    .toHaveAttribute('href', '/fr/offers/migration');

  fireEvent.click(screen.getByRole('link', { name: 'E-mail professionnel' }));
  expect(await screen.findByRole('heading', { name: /votre nom inspire confiance/i }))
    .toBeInTheDocument();
  expect(window.location.pathname).toBe('/fr/offers/email');
  expect(window.location.hash).toBe('');
  expect(screen.getByRole('link', { name: 'Tableau de bord' })).not.toHaveAttribute('aria-current');

  fireEvent.click(screen.getByRole('link', { name: 'Tableau de bord' }));
  expect(await screen.findByRole('heading', { name: 'Tableau de bord admin' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Tableau de bord' })).toHaveAttribute('aria-current', 'page');
});

test('approves draft pricing and publishes a service directly from the dashboard', async () => {
  window.history.replaceState({}, '', '/fr/dashboard');
  window.sessionStorage.setItem('professionalmail.authToken', 'admin-token');
  let approved = false;
  const draftProduct = {
    id: 8,
    sku: 'HOST-ESSENTIAL',
    family_id: 2,
    family_name: 'Web hosting',
    name_fr: 'Hébergement Essentiel',
    name_en: 'Essential Hosting',
    latest_version_price: '36000',
    latest_version_status: 'draft',
    is_live: false,
    is_published: false,
  };
  const publishedProduct = {
    ...draftProduct,
    latest_version_status: 'approved',
    is_live: true,
    is_published: true,
  };

  global.fetch.mockImplementation((url, options = {}) => {
    if (url === '/api/accounts/me/') {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          id: 1,
          email: 'admin@example.com',
          first_name: 'Admin',
          is_staff: true,
        }),
      });
    }
    if (url === '/api/accounts/admin/dashboard/') {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          users: { total: 0, new_this_month: 0, monthly: [], recent: [] },
          organizations: 0,
          catalogue: {
            families: 1,
            products: 1,
            published_products: approved ? 1 : 0,
            draft_products: approved ? 0 : 1,
            approved_versions: approved ? 1 : 0,
          },
          payments: { available: false },
          subscriptions: { available: false },
        }),
      });
    }
    if (url === '/api/catalogue/admin/families/') {
      return Promise.resolve({
        ok: true,
        json: async () => [{ id: 2, code: 'hosting', name_en: 'Web hosting', is_active: true }],
      });
    }
    if (url === '/api/catalogue/admin/products/' && options.method === undefined) {
      return Promise.resolve({
        ok: true,
        json: async () => [approved ? publishedProduct : draftProduct],
      });
    }
    if (url === '/api/catalogue/admin/products/8/approve/' && options.method === 'POST') {
      approved = true;
      return Promise.resolve({ ok: true, json: async () => publishedProduct });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });

  render(<App />);
  await screen.findByRole('heading', { name: 'Tableau de bord admin' });
  fireEvent.click(screen.getByRole('tab', { name: 'Services' }));
  const approveButton = await screen.findByRole('button', { name: 'Valider et publier' });

  fireEvent.click(approveButton);

  expect(await screen.findByText('Tarif validé et service publié.')).toBeInTheDocument();
  expect(await screen.findByText('Publié')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/catalogue/admin/products/8/approve/',
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Token admin-token' }),
    }),
  );
});

test('shows localized category and both prices, and lets staff modify a service', async () => {
  window.history.replaceState({}, '', '/en/dashboard');
  window.sessionStorage.setItem('professionalmail.authToken', 'admin-token');
  let product = {
    id: 8,
    sku: 'HOST-ESSENTIAL',
    family_id: 2,
    family_name_fr: 'Hébergement web',
    family_name_en: 'Web hosting',
    name_fr: 'Hébergement Essentiel',
    name_en: 'Essential Hosting',
    latest_version_price: '36000',
    latest_version_renewal_price: '30000',
    latest_version_billing_term: 'annual',
    latest_version_status: 'approved',
    is_live: true,
    is_published: true,
  };
  global.fetch.mockImplementation((url, options = {}) => {
    if (url === '/api/accounts/me/') {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          id: 1,
          email: 'admin@example.com',
          first_name: 'Admin',
          is_staff: true,
        }),
      });
    }
    if (url === '/api/accounts/admin/dashboard/') {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          users: { total: 0, new_this_month: 0, monthly: [], recent: [] },
          organizations: 0,
          catalogue: {
            families: 1,
            products: 1,
            published_products: 1,
            draft_products: 0,
            approved_versions: 1,
          },
          payments: { available: false },
          subscriptions: { available: false },
        }),
      });
    }
    if (url === '/api/catalogue/admin/families/') {
      return Promise.resolve({
        ok: true,
        json: async () => [{
          id: 2,
          code: 'hosting',
          name_fr: 'Hébergement web',
          name_en: 'Web hosting',
          is_active: true,
        }],
      });
    }
    if (url === '/api/catalogue/admin/products/' && options.method === undefined) {
      return Promise.resolve({ ok: true, json: async () => [product] });
    }
    if (url === '/api/catalogue/admin/products/8/' && options.method === 'PATCH') {
      const changes = JSON.parse(options.body);
      product = {
        ...product,
        ...changes,
        name_en: 'Essential Web Hosting',
        latest_version_renewal_price: changes.renewal_price,
        latest_version_billing_term: changes.billing_term,
      };
      return Promise.resolve({ ok: true, json: async () => product });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });

  render(<App />);
  await screen.findByRole('heading', { name: 'Admin dashboard' });
  fireEvent.click(screen.getByRole('tab', { name: 'Services' }));

  expect(await screen.findByText('Web hosting')).toBeInTheDocument();
  expect(screen.getByText('36,000 XAF')).toBeInTheDocument();
  expect(screen.getByText('Initial price annually')).toBeInTheDocument();
  expect(screen.getByText('30,000 XAF')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Modify' }));
  fireEvent.change(screen.getByLabelText('Name in English'), {
    target: { value: 'Essential Web Hosting' },
  });
  fireEvent.change(screen.getByLabelText('Renewal price (XAF)'), {
    target: { value: '32000' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('Service changes saved.')).toBeInTheDocument();
  expect(await screen.findByText('Essential Web Hosting')).toBeInTheDocument();
  expect(screen.getByText('32,000 XAF')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/catalogue/admin/products/8/',
    expect.objectContaining({
      method: 'PATCH',
      body: expect.stringContaining('"renewal_price":"32000"'),
    }),
  );
});

test('requires sign-in to continue from a public offer and preserves the chosen bundle', async () => {
  global.fetch.mockImplementation((url) => {
    if (url === '/api/catalogue/products/?family=email') {
      return Promise.resolve({ ok: true, json: async () => [publishedOffer] });
    }
    return Promise.resolve({
      ok: true,
      text: async () => JSON.stringify({
        token: 'test-token',
        user: { first_name: 'Amina', email: 'amina@example.com' },
      }),
    });
  });
  render(<App />);

  const emailCard = screen.getByRole('heading', { name: 'E-mail professionnel' })
    .closest('article');
  fireEvent.click(within(emailCard).getByRole('button', { name: /voir les offres disponibles/i }));
  fireEvent.click(await screen.findByRole('button', { name: /se connecter pour continuer/i }));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /ravi de vous revoir/i })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
    target: { value: 'amina@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Mot de passe'), {
    target: { value: 'CorrectHorseBattery9!' },
  });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {
    name: 'Se connecter',
    exact: true,
  }));

  expect(await screen.findByRole('heading', { name: 'Les offres disponibles' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Choisissez votre moyen de paiement' }))
    .toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/catalogue/products/?family=email',
    expect.objectContaining({
      headers: { Authorization: 'Token test-token' },
    }),
  );
});

test('creates an account and signs it in immediately with the registration response', async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    status: 201,
    text: async () => JSON.stringify({
      token: 'new-account-token',
      user: { email: 'amina@example.com', first_name: 'Amina' },
      organization: { name: 'Amina SARL' },
    }),
  });
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: /connexion/i }));
  fireEvent.click(screen.getByRole('button', { name: /créer un compte/i }));
  fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Amina' } });
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Njoya' } });
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
    target: { value: 'amina@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Entreprise ou organisation'), {
    target: { value: 'Amina SARL' },
  });
  fireEvent.change(screen.getByLabelText('Mot de passe'), {
    target: { value: 'CorrectHorseBattery9!' },
  });
  fireEvent.click(screen.getByRole('button', { name: /créer mon compte/i }));

  expect(await screen.findByText(/bonjour, amina/i)).toBeInTheDocument();
  const userAvatar = document.querySelector('.nav-user-avatar');
  expect(userAvatar).toHaveTextContent('A');
  expect(userAvatar.querySelector('.nav-online-dot')).toBeInTheDocument();
  expect(window.sessionStorage.getItem('professionalmail.authToken')).toBe('new-account-token');
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/accounts/register/',
    expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining('"organization_name":"Amina SARL"'),
    }),
  );
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('signing in after selecting an offer opens the catalogue-priced bundle and payment choices', async () => {
  global.fetch.mockImplementation((url, options) => {
    if (url === '/api/accounts/login/') {
      return Promise.resolve({
        ok: true,
        text: async () => JSON.stringify({
          token: 'test-token',
          user: { first_name: 'Amina', email: 'amina@example.com' },
        }),
      });
    }

    if (url === '/api/catalogue/products/?family=email') {
      return Promise.resolve({ ok: true, json: async () => [publishedOffer] });
    }

    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  render(<App />);

  const emailCard = screen.getByRole('heading', { name: 'E-mail professionnel' })
    .closest('article');
  fireEvent.click(within(emailCard).getByRole('button', { name: /voir les offres disponibles/i }));
  expect(await screen.findByRole('heading', { name: /votre nom inspire confiance/i }))
    .toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: /se connecter pour continuer/i }));
  const loginDialog = screen.getByRole('dialog');
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
    target: { value: 'amina@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Mot de passe'), {
    target: { value: 'CorrectHorseBattery9!' },
  });
  fireEvent.click(within(loginDialog).getByRole('button', {
    name: 'Se connecter',
    exact: true,
  }));

  expect(await screen.findByRole('heading', { name: 'Les offres disponibles' })).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/catalogue/products/?family=email',
    expect.objectContaining({
      headers: { Authorization: 'Token test-token' },
    }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Pack Équipe' }),
  ).toBeInTheDocument();
  expect(
    screen.getAllByText((_, element) => element.textContent.replace(/\u202f/g, ' ') === '25 000 XAF'),
  ).toHaveLength(2);
  expect(screen.getByText('Une offre publiée par le catalogue.')).toBeInTheDocument();

  expect(screen.getByRole('heading', { name: 'Choisissez votre moyen de paiement' })).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(/Orange Money/));
  expect(screen.getByLabelText(/Orange Money/)).toBeChecked();
  expect(screen.getByLabelText(/MTN Mobile Money/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /paiement bientôt disponible/i })).toBeDisabled();
  expect(global.fetch).not.toHaveBeenCalledWith(
    expect.stringMatching(/payment|checkout|order/i),
    expect.anything(),
  );
});

test('old email verification links no longer trigger a verification request', () => {
  window.history.replaceState({}, '', '/fr/verify-email/?token=verification-token');
  render(<App />);

  expect(screen.getByRole('heading', { name: /votre entreprise avance/i })).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('switches the landing page to English', () => {
  jest.useFakeTimers();
  render(<App />);
  expect(screen.getByText('Une adresse email à votre nom. Un domaine qui vous ressemble. Les services dont votre équipe a besoin, réunis dans un espace où vous pouvez choisir votre offre, payer et suivre sa mise en service.'))
    .toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'EN' }));

  expect(screen.getByRole('heading', { name: /Give your business a digital presence you can grow\./ }))
    .toBeInTheDocument();
  expect(screen.getByText('Start with an email address on your own domain. Add the services your team needs and manage purchases, activation and renewals from a clear customer account.'))
    .toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Find the name for your next step.' }))
    .toBeInTheDocument();
  expect(screen.getByText('Search for a domain or use one you already own. Then choose the email, hosting or project service that fits your activity.'))
    .toBeInTheDocument();

  act(() => {
    jest.advanceTimersByTime(9000);
  });
  expect(document.querySelector('.hero-rotating-copy')).toHaveClass('is-hidden');

  act(() => {
    jest.advanceTimersByTime(350);
  });
  expect(screen.getByRole('heading', { name: 'Build a recognisable professional identity.' }))
    .toBeInTheDocument();

  act(() => {
    jest.advanceTimersByTime(9350);
  });
  expect(screen.getByRole('heading', { name: 'Follow your order from payment to setup.' }))
    .toBeInTheDocument();

  act(() => {
    jest.advanceTimersByTime(9350);
  });
  expect(screen.getByRole('heading', { name: 'Already have a website or email service?' }))
    .toBeInTheDocument();
  expect(screen.getByText('Plan its move with our team. We review the existing setup and agree the migration steps before making changes.'))
    .toBeInTheDocument();
});

test('shows detailed reasons to choose ProfessionalMail and navigates its image carousel', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: /le bon partenaire fait toute la différence/i }))
    .toBeInTheDocument();
  expect(screen.getByText(/Africa Venture Group, basé à Douala/i)).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /une équipe échange autour d’ordinateurs/i }))
    .toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Diapositive suivante' }));

  expect(screen.getByRole('heading', { name: 'Les essentiels pour votre activité' }))
    .toBeInTheDocument();
  expect(screen.getByRole('img', { name: /un ordinateur portable affiche du code/i }))
    .toBeInTheDocument();
  expect(screen.getByRole('group', { name: '2 / 3' })).toBeInTheDocument();
});

test('automatically slides the carousel from right to left', () => {
  jest.useFakeTimers();
  render(<App />);

  const carousel = screen.getByRole('region', { name: 'Pourquoi choisir ProfessionalMail' });
  const track = carousel.querySelector('.why-carousel-track');
  expect(track).toHaveStyle({ transform: 'translateX(-0%)' });

  act(() => {
    jest.advanceTimersByTime(5000);
  });

  expect(screen.getByRole('group', { name: '2 / 3' })).toBeInTheDocument();
  expect(track).toHaveStyle({ transform: 'translateX(-100%)' });
});

test('homepage domain action opens published domain offers', async () => {
  global.fetch
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        extensions: ['.com', '.net', '.org', '.io', '.co', '.app', '.br.com'],
      }),
    })
    .mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      results: [
        { domain: 'materio.com', available: false, currency: 'USD' },
        {
          domain: 'materio.net',
          available: true,
          years: 1,
          price: 12,
          renewalPrice: 15,
          currency: 'USD',
        },
        { domain: 'materio.org', available: false, currency: 'USD' },
        {
          domain: 'materio.co',
          available: true,
          years: 1,
          price: 20,
          renewalPrice: 20,
          currency: 'USD',
        },
        { domain: 'materio.app', available: false, currency: 'USD' },
        { domain: 'materio.br.com', available: false, currency: 'USD' },
      ],
    }),
    });
  const { container } = render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Trouver mon domaine' }));
  expect(screen.getByRole('heading', { name: 'Choisissez le nom que vos clients retiendront.' }))
    .toBeInTheDocument();
  expect(screen.getByText('Votre domaine relie votre marque, votre site et votre messagerie. Recherchez un nom qui représente votre activité et comparez les extensions proposées.'))
    .toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Recherchez votre nom de domaine' })).toBeInTheDocument();
  expect(await screen.findByRole('checkbox', { name: '.br.com' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '.app' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '.com' })).toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: '.io' }));
  expect(screen.getByRole('checkbox', { name: '.io' })).not.toBeChecked();
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom de domaine souhaité' }), {
    target: { value: 'materio.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Vérifier la disponibilité' }));
  expect(await screen.findAllByText('Disponible')).toHaveLength(2);
  expect(screen.getAllByText('Indisponible')).toHaveLength(4);
  const netResult = screen.getByRole('heading', { name: 'materio.net' }).closest('.domain-result');
  expect(within(netResult).getByText((content, element) => (
    element.tagName === 'DD' && content.includes('13,80')
  ))).toBeInTheDocument();
  expect(within(netResult).getByText((content, element) => (
    element.tagName === 'DD' && content.includes('17,25')
  ))).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Ajouter au panier' })[0]);
  const cart = screen.getByRole('dialog', { name: 'Votre panier de domaines' });
  expect(within(cart).getByRole('heading', { name: 'materio.net' })).toBeInTheDocument();
  expect(within(cart).getAllByText((content, element) => (
    element.tagName === 'STRONG' && content.includes('13,80')
  ))).toHaveLength(2);
  expect(within(cart).getByText((content, element) => (
    element.tagName === 'STRONG' && content.includes('17,25')
  ))).toBeInTheDocument();
  fireEvent.click(within(cart).getByRole('button', { name: 'Retirer du panier' }));
  expect(within(cart).getByText('Votre panier est vide.')).toBeInTheDocument();
  fireEvent.click(within(cart).getByRole('button', { name: 'Fermer le panier' }));
  expect(container.querySelector('.domain-cart-overlay')).not.toHaveClass('is-open');
  expect(window.sessionStorage.getItem('professionalmail.domainCart')).toBe('[]');
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/domains/search/',
    expect.objectContaining({
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: 'materio.com',
        extensions: ['.com', '.net', '.org', '.co', '.app', '.br.com'],
      }),
    }),
  );
});

test.each([
  {
    name: 'Business Space',
    path: '/fr/offers/business-space',
    title: 'Un espace professionnel qui suit le rythme de votre équipe.',
    paragraph: 'Choisissez une offre selon le nombre d’utilisateurs, la capacité et les outils inclus. Ajoutez les membres autorisés, définissez leurs responsabilités et retrouvez les informations de facturation sans multiplier les échanges.',
  },
  {
    name: 'website services',
    path: '/fr/offers/websites',
    title: 'Un site qui présente votre activité et facilite la prochaine action.',
    paragraph: 'Choisissez une formule selon vos pages, vos langues et le niveau d’accompagnement attendu. Le périmètre précise les contenus à fournir, les livrables, les étapes de validation et les services récurrents.',
  },
  {
    name: 'hosting and VPS',
    path: '/fr/offers/hosting-vps',
    title: 'Un hébergement adapté à votre site et à son évolution.',
    paragraph: 'Comparez le nombre de sites, le stockage, le trafic autorisé, les bases de données et les outils d’administration. Vérifiez les technologies compatibles et les services inclus avant de valider votre commande.',
  },
  {
    name: 'migration and protection',
    path: '/fr/offers/migration',
    title: 'Préparez vos changements avec méthode.',
    paragraph: 'Nous convenons des étapes, d’une sauvegarde et des contrôles à réaliser. Le suivi indique ce qui est prêt, ce qui reste à fournir et quand la bascule peut être organisée. Les conditions de la mission précisent son périmètre et les éventuelles interruptions.',
  },
  {
    name: 'Business Space in English',
    path: '/en/offers/business-space',
    title: 'A professional space that grows with your team.',
    paragraph: 'Choose a plan by user count, capacity and included tools. Invite authorised members, define responsibilities and keep billing information accessible to the right people.',
  },
  {
    name: 'website services in English',
    path: '/en/offers/websites',
    title: 'A website that explains your business and helps visitors act.',
    paragraph: 'Choose a package by page count, language and level of ongoing assistance. The scope explains the content you provide, deliverables, review stages and recurring services.',
  },
  {
    name: 'hosting and VPS in English',
    path: '/en/offers/hosting-vps',
    title: 'Hosting sized for your website and its next stage.',
    paragraph: 'Compare website count, storage, traffic allowance, databases and administration tools. Check the supported technologies and included services before confirming your order.',
  },
  {
    name: 'migration and protection in English',
    path: '/en/offers/migration',
    title: 'Plan a service move with a clear method.',
    paragraph: 'We agree the steps, a backup and the checks needed for completion. The project status shows what is ready, what information is missing and when the switch can be scheduled. The mission terms define its scope and any expected interruption.',
  },
])('renders the supplied $name copy', async ({ path, title, paragraph }) => {
  window.history.replaceState({}, '', path);
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => [],
  });
  render(<App />);

  expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  expect(screen.getByText(paragraph)).toBeInTheDocument();
});

test('adds the French contact copy and sends form details to the WhatsApp support number', () => {
  const openWindow = jest.spyOn(window, 'open').mockImplementation(() => null);
  render(<App />);

  expect(screen.getByRole('heading', {
    name: 'Une présence numérique organisée autour de votre activité.',
  })).toBeInTheDocument();
  expect(screen.getByText(
    'Votre confiance se construit avec des informations vérifiables. Consultez les conditions de vente, la politique de confidentialité et les règles de renouvellement avant de commander.',
  )).toBeInTheDocument();

  const form = screen.getByRole('form', { name: 'Parlez-nous de votre besoin' });
  fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Amina' } });
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Njoya' } });
  fireEvent.change(screen.getByLabelText('Numéro de téléphone'), {
    target: { value: '+237 600 000 000' },
  });
  fireEvent.change(screen.getByLabelText('Nom de l’entreprise (facultatif)'), {
    target: { value: 'Amina SARL' },
  });
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
    target: { value: 'amina@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Votre besoin ou message'), {
    target: { value: 'Migrer notre messagerie' },
  });
  fireEvent.submit(form);

  expect(screen.getByRole('status')).toHaveTextContent('Votre message est prêt dans WhatsApp.');
  expect(openWindow).toHaveBeenCalledWith(
    expect.stringContaining('https://wa.me/18329976205?text='),
    '_blank',
    'noopener,noreferrer',
  );
  const whatsappUrl = new URL(openWindow.mock.calls[0][0]);
  expect(whatsappUrl.searchParams.get('text')).toContain('Prénom : Amina');
  expect(whatsappUrl.searchParams.get('text')).toContain('Entreprise : Amina SARL');
  expect(whatsappUrl.searchParams.get('text')).toContain('Message : Migrer notre messagerie');
  expect(screen.getByLabelText('Nom de l’entreprise (facultatif)')).not.toBeRequired();
});

test('shows localized contact copy and form fields in English', () => {
  const openWindow = jest.spyOn(window, 'open').mockImplementation(() => null);
  window.history.replaceState({}, '', '/en');
  render(<App />);

  expect(screen.getByRole('heading', {
    name: 'A digital presence organised around your business.',
  })).toBeInTheDocument();
  expect(screen.getByText(
    'Trust depends on information you can check. Review the sales terms, privacy information and renewal rules before ordering.',
  )).toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'Tell us what you need' })).toBeInTheDocument();
  expect(screen.getByLabelText('First name')).toBeRequired();
  expect(screen.getByLabelText('Company name (optional)')).not.toBeRequired();
  expect(screen.getByRole('button', { name: 'Send via WhatsApp' })).toBeInTheDocument();

  const form = screen.getByRole('form', { name: 'Tell us what you need' });
  fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Amina' } });
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Njoya' } });
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+237 600 000 000' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'amina@example.com' } });
  fireEvent.change(screen.getByLabelText('Your needs or message'), {
    target: { value: 'Move our email service' },
  });
  fireEvent.submit(form);

  expect(screen.getByRole('status')).toHaveTextContent('Your message is ready in WhatsApp.');
  expect(openWindow).toHaveBeenCalled();
});
