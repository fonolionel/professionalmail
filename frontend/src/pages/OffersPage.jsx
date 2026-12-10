import { useEffect, useState } from 'react';
import { FiArrowLeft, FiArrowUpRight, FiGlobe, FiGrid, FiLayout, FiMail, FiServer, FiShield, FiStar, FiX } from 'react-icons/fi';
import PaymentMethodDialog from '../components/PaymentMethodDialog';
import './OffersPage.css';

import { API_BASE_URL } from '../config';

async function readPayPalResponse(response, language) {
  const body = await response.text();
  try {
    const data = body ? JSON.parse(body) : {};
    return data && typeof data === 'object' ? data : {};
  } catch {
    const message = language === 'fr'
      ? `Réponse invalide du serveur de paiement (HTTP ${response.status}).`
      : `Invalid payment server response (HTTP ${response.status}).`;
    throw new Error(message);
  }
}

const categories = {
  email: {
    fr: {
      eyebrow: 'E-MAIL PROFESSIONNEL',
      title: 'Votre nom inspire confiance jusque dans votre boîte de réception.',
      intro: 'Une adresse comme contact@example.com aide vos clients à reconnaître votre entreprise à chaque échange. Choisissez le nombre de boîtes et la capacité dont vous avez besoin, puis associez votre domaine.',
      copyParagraphs: [
        'Vous travaillez seul ? Commencez avec une offre personnelle et un espace clairement défini.',
        'Vous gérez une équipe ? Comparez les offres Business, leurs capacités par boîte et les fonctions incluses.',
        'Votre tableau de comparaison précise les limites, le renouvellement et le niveau d’accompagnement.',
        'Retrouvez vos messages sur le webmail ou configurez une application compatible avec votre offre. Les guides de mise en route expliquent les étapes et les paramètres à utiliser.',
        'Si vous possédez déjà une messagerie, préparez son transfert avec notre équipe. Avant de commander, vérifiez le domaine utilisé, le nombre de boîtes souhaité et le volume à migrer. Ces informations nous permettent de préparer une configuration adaptée et de vous indiquer les prochaines étapes.',
      ],
    },
    en: {
      eyebrow: 'PROFESSIONAL EMAIL',
      title: 'Make your business recognisable in every email.',
      intro: 'An address such as contact@example.com carries your business identity into each conversation. Choose the mailbox count and storage you need, then connect your domain.',
      copyParagraphs: [
        'Working independently? Start with a personal plan and a clear account storage allowance.',
        'Managing a team? Compare Business plans, their storage per mailbox and the features included.',
        'The comparison explains limits, renewal terms and the available support.',
        'Use webmail or configure a compatible mail application. Setup guides show the steps and settings for your service.',
        'If you already have email elsewhere, plan the transfer with our team. Before ordering, confirm the domain, the number of mailboxes and the volume of existing mail. These details help us prepare the setup and explain what happens next.',
      ],
    },
    icon: FiMail,
    codes: 'email',
  },
  domain: {
    fr: {
      eyebrow: 'NOM DE DOMAINE',
      title: 'Choisissez le nom que vos clients retiendront.',
      intro: 'Votre domaine relie votre marque, votre site et votre messagerie. Recherchez un nom qui représente votre activité et comparez les extensions proposées.',
      copyParagraphs: [
        'La disponibilité d’un domaine peut évoluer. Elle doit être confirmée auprès du fournisseur avant toute commande.',
        'Vous avez déjà un domaine ? Vous pouvez le connecter à un service compatible ou préparer son transfert. Consultez les conditions de l’extension et vérifiez les accès nécessaires avant de commencer.',
        'Les coordonnées du titulaire doivent être exactes. Elles servent à gérer le domaine et les démarches qui peuvent être demandées par le registre. Retrouvez ses échéances et les actions disponibles dans votre compte.',
      ],
    },
    en: {
      eyebrow: 'DOMAIN NAME',
      title: 'Choose a name your customers will remember.',
      intro: 'Your domain connects your brand, website and email. Search for a name that represents your activity and compare the extensions on offer.',
      copyParagraphs: [
        'A domain’s availability can change. The provider must confirm it before any order is placed.',
        'Already own a domain? Connect it to a compatible service or prepare a transfer. Check the extension’s conditions and make sure you have the required access before starting.',
        'Registrant contact information must be accurate. It supports domain management and any checks required by the registry. Your account brings together expiry dates and the actions available for the domain.',
      ],
    },
    icon: FiGlobe,
    codes: 'domain',
  },
  'business-space': {
    fr: {
      eyebrow: 'BUSINESS SPACE',
      title: 'Un espace professionnel qui suit le rythme de votre équipe.',
      intro: 'Quand une équipe grandit, elle a besoin de savoir qui dispose d’un accès, quels services sont actifs et quand ils se renouvellent. Espace Entreprise rassemble ces informations dans un cadre simple à administrer.',
      copyParagraphs: [
        'Choisissez une offre selon le nombre d’utilisateurs, la capacité et les outils inclus. Ajoutez les membres autorisés, définissez leurs responsabilités et retrouvez les informations de facturation sans multiplier les échanges.',
        'Votre fiche d’offre détaille les fonctions de collaboration disponibles et les conditions d’accès. Les administrateurs disposent des actions prévues pour cette offre. Les membres retrouvent les services qui leur sont attribués.',
        'Préparez votre démarrage avec une liste de collaborateurs, votre domaine et les besoins de votre organisation. Notre parcours de mise en route vous indique les informations à fournir et les étapes de configuration.',
      ],
    },
    en: {
      eyebrow: 'BUSINESS SPACE',
      title: 'A professional space that grows with your team.',
      intro: 'As a team grows, it needs a clear view of who has access, which services are active and when they renew. Business Space brings that information into an environment the organisation can manage.',
      copyParagraphs: [
        'Choose a plan by user count, capacity and included tools. Invite authorised members, define responsibilities and keep billing information accessible to the right people.',
        'The plan description lists the collaboration features available and their access conditions. Administrators receive the controls supported by that plan. Members see the services assigned to them.',
        'Prepare a list of colleagues, your domain and the organisation’s requirements. The onboarding flow explains what to provide and how setup will proceed.',
      ],
    },
    icon: FiGrid,
    codes: 'business-space',
  },
  'hosting-vps': {
    fr: {
      eyebrow: 'HÉBERGEMENT & VPS',
      title: 'Un hébergement adapté à votre site et à son évolution.',
      intro: 'Votre site doit pouvoir présenter votre activité et répondre à ses visiteurs. Choisissez une offre dont les ressources et les conditions correspondent à votre projet.',
      copyParagraphs: [
        'Comparez le nombre de sites, le stockage, le trafic autorisé, les bases de données et les outils d’administration. Vérifiez les technologies compatibles et les services inclus avant de valider votre commande.',
        'Associez un domaine existant ou préparez un nouvel enregistrement. Une fois le service activé, votre espace client indique les étapes de configuration et les accès disponibles. Retrouvez la capacité utilisée, les échéances et le support lié à votre hébergement.',
        'Vous déménagez un site ? Préparez une migration avec une sauvegarde et un contrôle des fonctions importantes. Les conditions de votre offre précisent la sauvegarde, la restauration et les responsabilités de maintenance.',
        'Des ressources définies pour vos applications. Un VPS permet de déployer un environnement adapté à votre application. Comparez le processeur, la mémoire, le stockage et le réseau, puis choisissez les options compatibles avec votre projet.',
        'Précisez votre système, la région disponible et les sauvegardes souhaitées. Votre récapitulatif distingue les ressources incluses, les licences et les services de gestion éventuellement ajoutés.',
        'Après activation, suivez l’état du serveur et les informations utiles depuis votre espace client. Les actions disponibles dépendent de l’offre et de vos autorisations. Une opération qui interrompt le service ou efface des données demande une confirmation explicite.',
        'Vous hésitez sur le dimensionnement ? Décrivez votre application, son trafic et les compétences de votre équipe. Nous pourrons préparer une configuration et préciser les responsabilités d’exploitation.',
      ],
    },
    en: {
      eyebrow: 'HOSTING & VPS',
      title: 'Hosting sized for your website and its next stage.',
      intro: 'Your website needs resources that match the way it is used. Choose a plan with clear capacity, compatible software and understandable operating terms.',
      copyParagraphs: [
        'Compare website count, storage, traffic allowance, databases and administration tools. Check the supported technologies and included services before confirming your order.',
        'Connect an existing domain or prepare a new registration. Once the service is active, the customer area shows setup steps and available access. Keep track of usage, renewal dates and support for the hosting service.',
        'Moving a website? Plan a migration with a backup and checks of its important functions. The offer explains backup, restoration and maintenance responsibilities.',
        'Defined resources for the applications you run. A VPS gives your application a configurable environment. Compare processor, memory, storage and network allowances, then choose options compatible with your project.',
        'Select an available operating system, region and backup option. The order summary separates included resources, licences and any additional management service.',
        'After activation, follow the server state and service details from your customer area. Available actions depend on the plan and your permissions. An operation that interrupts service or removes data requires explicit confirmation.',
        'Need help with sizing? Describe the application, expected traffic and your team’s operating experience. We can prepare a configuration and explain who will manage each part.',
      ],
    },
    icon: FiServer,
    codes: 'hosting,vps',
  },
  websites: {
    fr: {
      eyebrow: 'SERVICES WEB',
      title: 'Un site qui présente votre activité et facilite la prochaine action.',
      intro: 'Vos visiteurs doivent comprendre ce que vous proposez, trouver l’information utile et savoir comment vous contacter. Nous concevons ou améliorons votre site autour de ces besoins.',
      copyParagraphs: [
        'Choisissez une formule selon vos pages, vos langues et le niveau d’accompagnement attendu. Le périmètre précise les contenus à fournir, les livrables, les étapes de validation et les services récurrents.',
        'Votre projet dispose d’un espace de suivi. Transmettez les éléments demandés, consultez les propositions et regroupez vos retours. Chaque étape conserve son statut et les validations nécessaires au lancement.',
        'Votre site existe déjà ? Une évaluation permet de préparer une intervention adaptée. Les besoins spécifiques, comme une liaison CRM ou un portail, font l’objet d’un périmètre et d’un devis avant réalisation.',
      ],
    },
    en: {
      eyebrow: 'WEBSITE SERVICES',
      title: 'A website that explains your business and helps visitors act.',
      intro: 'Visitors should understand your offer, find the information they need and know what to do next. We build or improve your website around those tasks.',
      copyParagraphs: [
        'Choose a package by page count, language and level of ongoing assistance. The scope explains the content you provide, deliverables, review stages and recurring services.',
        'Your project has its own workspace. Submit the requested materials, review proposals and consolidate feedback. Each milestone records its progress and the approvals required for launch.',
        'Already have a site? An assessment helps define suitable improvements. Requirements such as a CRM connection or portal receive an agreed scope and quote before implementation.',
      ],
    },
    icon: FiLayout,
    codes: 'websites',
  },
  migration: {
    fr: {
      eyebrow: 'MIGRATION & PROTECTION',
      title: 'Préparez vos changements avec méthode.',
      intro: 'Changer de messagerie ou d’hébergement demande de connaître ce qui existe avant d’agir. Notre parcours de migration commence par un inventaire du service, des données et des accès nécessaires.',
      copyParagraphs: [
        'Nous convenons des étapes, d’une sauvegarde et des contrôles à réaliser. Le suivi indique ce qui est prêt, ce qui reste à fournir et quand la bascule peut être organisée. Les conditions de la mission précisent son périmètre et les éventuelles interruptions.',
        'Pour les sauvegardes, choisissez une offre selon les données à protéger, leur volume et la durée de conservation. La fiche précise la fréquence, le lieu de stockage et la procédure de restauration.',
        'Le certificat SSL contribue à protéger les échanges HTTPS avec votre site. Vérifiez le type de certificat, les domaines couverts et le renouvellement. Sa mise en place s’inscrit dans l’entretien global de votre site.',
      ],
    },
    en: {
      eyebrow: 'MIGRATION & PROTECTION',
      title: 'Plan a service move with a clear method.',
      intro: 'Moving email or hosting begins with understanding the existing service. Our migration journey records the systems, data and access required before work starts.',
      copyParagraphs: [
        'We agree the steps, a backup and the checks needed for completion. The project status shows what is ready, what information is missing and when the switch can be scheduled. The mission terms define its scope and any expected interruption.',
        'Choose backup services by the data protected, capacity and retention period. The offer states backup frequency, storage location and restoration procedure.',
        'An SSL certificate helps protect HTTPS communication with your site. Check its type, covered domains and renewal terms. Certificate management forms part of maintaining the wider website.',
      ],
    },
    icon: FiShield,
    codes: 'migration',
  },
};

const copy = {
  fr: {
    back: 'Retour aux solutions',
    priceIntro: 'Tarifs publiés au catalogue',
    loading: 'Chargement des offres…',
    emptyTitle: 'Aucune offre publiée pour le moment',
    emptyText: 'Les offres et leurs prix apparaîtront ici dès qu’ils seront ajoutés et approuvés dans le catalogue.',
    errorTitle: 'Les offres ne sont pas disponibles',
    errorText: 'Le catalogue n’a pas pu être chargé. Vérifiez votre connexion puis réessayez.',
    retry: 'Réessayer',
    monthly: 'par mois',
    annual: 'par an',
    setup: 'Mise en service',
    renewal: 'Renouvellement',
    included: 'Inclus dans cette offre',
    mailbox: (count) => `${count} boîte(s) e-mail`,
    storage: (amount) => `${amount} Mo de stockage`,
    features: (items) => items.join(', '),
    taxIncluded: 'Taxes incluses',
    taxExcluded: 'Taxes non incluses',
    select: 'Choisir cette offre',
    signIn: 'Se connecter pour continuer',
    noDescription: 'Contactez notre équipe pour en savoir plus sur cette offre.',
    contact: 'Une question sur une offre ? Contactez notre équipe.',
    contactLink: 'Nous contacter',
    notFound: 'Cette catégorie d’offres n’existe pas.',
    domainSearch: {
      formLabel: 'Recherche de nom de domaine',
      title: 'Recherchez votre nom de domaine',
      description: 'Utilisez les filtres pour optimiser votre recherche',
      nameLabel: 'Nom de domaine souhaité',
      namePlaceholder: 'ex. materio.com',
      extensionsLabel: 'Comparer les extensions',
      submit: 'Vérifier la disponibilité',
      unavailable: 'La recherche de disponibilité et les tarifs du fournisseur ne sont pas encore connectés. Aucun résultat n’a été inventé.',
    },
  },
  en: {
    back: 'Back to solutions',
    priceIntro: 'Prices published in the catalogue',
    loading: 'Loading offers…',
    emptyTitle: 'No offers published yet',
    emptyText: 'Offers and prices will appear here once they are added to and approved in the catalogue.',
    errorTitle: 'Offers are unavailable',
    errorText: 'The catalogue could not be loaded. Check your connection and try again.',
    retry: 'Try again',
    monthly: 'per month',
    annual: 'per year',
    setup: 'Setup',
    renewal: 'Renewal',
    included: 'Included with this offer',
    mailbox: (count) => `${count} mailbox(es)`,
    storage: (amount) => `${amount} MB storage`,
    features: (items) => items.join(', '),
    taxIncluded: 'Tax included',
    taxExcluded: 'Tax not included',
    select: 'Choose this offer',
    signIn: 'Sign in to continue',
    noDescription: 'Contact our team to learn more about this offer.',
    contact: 'Questions about an offer? Contact our team.',
    contactLink: 'Contact us',
    notFound: 'This offers category does not exist.',
    domainSearch: {
      formLabel: 'Domain name search',
      title: 'Search for your domain name',
      description: 'Use the filters to optimize your search.',
      nameLabel: 'Domain name',
      namePlaceholder: 'e.g. materio.com',
      extensionsLabel: 'Compare extensions',
      submit: 'Check availability',
      unavailable: 'Live availability checks and provider prices are not connected yet. No results have been fabricated.',
    },
  },
};

const EMAIL_PLANS = [
  { sku: 'PM-PER-BAS', audience: 'personal', name: 'Personal Basic', nameFr: 'Personnel Basic', mailboxes: '1', storage: '1 GB total', storageFr: '1 Go au total', price: 15000 },
  { sku: 'PM-PER-PWR', audience: 'personal', name: 'Personal Power', nameFr: 'Personnel Power', mailboxes: '5', storage: '10 GB total', storageFr: '10 Go au total', price: 30000 },
  { sku: 'PM-PER-ULT', audience: 'personal', name: 'Personal Ultimate', nameFr: 'Personnel Ultimate', mailboxes: '15', storage: '25 GB total', storageFr: '25 Go au total', price: 45000 },
  { sku: 'PM-PER-DLX', audience: 'personal', name: 'Personal Deluxe', nameFr: 'Personnel Deluxe', mailboxes: 'Unlimited*', mailboxesFr: 'Illimitées*', storage: '100 GB total', storageFr: '100 Go au total', price: 60000 },
  { sku: 'PM-BIZ-STA', audience: 'business', name: 'Business Starter', mailboxes: '5', storage: '800 MB per mailbox', storageFr: '800 Mo par boîte', price: 50000 },
  { sku: 'PM-BIZ-BAS', audience: 'business', name: 'Business Basic', mailboxes: '20', storage: '3 GB per mailbox', storageFr: '3 Go par boîte', price: 60000 },
  { sku: 'PM-BIZ-PWR', audience: 'business', name: 'Business Power', mailboxes: '100', storage: '7 GB per mailbox', storageFr: '7 Go par boîte', price: 85000 },
  { sku: 'PM-BIZ-DLX', audience: 'business', name: 'Business Deluxe', mailboxes: 'Unlimited*', mailboxesFr: 'Illimitées*', storage: '14 GB per mailbox', storageFr: '14 Go par boîte', price: 105000 },
  { sku: 'PM-BIZ-FIX', audience: 'business', name: 'Business Fixed', mailboxes: 'Custom', mailboxesFr: 'Sur mesure', storage: 'Custom', storageFr: 'Sur mesure', price: null },
];
const WEBSITE_PLANS = [
  { sku: 'PM-WEB-PRESENCE', name: 'Presence', nameFr: 'Présence', price: 100000, fixed: true, delivery: 'A clear website presence for your organisation.', deliveryFr: 'Un site clair pour présenter votre organisation.' },
  { sku: 'PM-WEB-BUSINESS', name: 'Business', nameFr: 'Business', price: 200000, fixed: true, delivery: 'A fuller website package for a growing business.', deliveryFr: 'Une formule plus complète pour une entreprise en croissance.' },
  { sku: 'PM-WEB-CARE', name: 'Care', nameFr: 'Maintenance', fixed: false, delivery: 'Ongoing care, scoped to your website.', deliveryFr: 'Un accompagnement adapté à votre site.' },
  { sku: 'PM-WEB-CUSTOM', name: 'Custom Integration', nameFr: 'Intégration sur mesure', fixed: false, delivery: 'Custom integrations, quoted after reviewing requirements.', deliveryFr: 'Intégrations sur mesure, après étude de vos besoins.' },
];
const HOSTING_VPS_BENCHMARKS = [
  { sku: 'PM-HST-ECO', group: 'hosting', name: 'EKO Hosting', price: 15000, term: 'annual', resources: [['Sites', '2'], ['Storage', '2 GB']] },
  { sku: 'PM-HST-PRO', group: 'hosting', name: 'EKO PRO Hosting', price: 22000, term: 'annual', resources: [['Sites', '3'], ['Storage', '100 GB']] },
  { sku: 'PM-HST-BIZ', group: 'hosting', name: 'EKO BUSINESS Hosting', price: 49900, term: 'annual', resources: [['Sites', '10'], ['Storage', '500 GB']] },
  { sku: 'PM-VPS-153', group: 'vps', name: 'EKO VPS 153', price: 5417, term: 'monthly', resources: [['CPU cores', '4'], ['RAM', '8 GB'], ['SSD', '100 GB']] },
  { sku: 'PM-VPS-96', group: 'vps', name: 'EKO VPS 96', price: 7417, term: 'monthly', resources: [['CPU cores', '3'], ['RAM', '8 GB'], ['SSD', '400 GB']] },
];

function formatPrice(value, language, currency) {
  const amount = new Intl.NumberFormat(language === 'en' ? 'en-US' : 'fr-FR', {
    maximumFractionDigits: 0,
  }).format(Number(value));
  return `${amount} ${currency}`;
}

function getLocalizedValue(item, field, language) {
  return language === 'en'
    ? item[`${field}_en`] || item[`${field}_fr`]
    : item[`${field}_fr`] || item[`${field}_en`];
}

function OfferEntitlements({ entitlements, text }) {
  const details = [];
  if (Number.isFinite(entitlements?.mailboxes)) {
    details.push(text.mailbox(entitlements.mailboxes));
  }
  if (Number.isFinite(entitlements?.storage_mb)) {
    details.push(text.storage(entitlements.storage_mb));
  }
  if (Array.isArray(entitlements?.features) && entitlements.features.length) {
    details.push(text.features(entitlements.features));
  }

  if (!details.length) {
    return null;
  }

  return (
    <div className="public-offer-included">
      <strong>{text.included}</strong>
      <ul>
        {details.map((detail) => <li key={detail}>{detail}</li>)}
      </ul>
    </div>
  );
}

function OffersPage({ language, categorySlug, isAuthenticated, onBack, onChooseOffer, onRequestLogin }) {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [rotatingCopyIndex, setRotatingCopyIndex] = useState(0);
  const [rotatingCopyVisible, setRotatingCopyVisible] = useState(true);
  const [domainName, setDomainName] = useState('');
  const [domainExtensions, setDomainExtensions] = useState([]);
  const [selectedDomainExtensions, setSelectedDomainExtensions] = useState([]);
  const [domainExtensionsLoading, setDomainExtensionsLoading] = useState(false);
  const [domainExtensionsError, setDomainExtensionsError] = useState('');
  const [domainExtensionFilter, setDomainExtensionFilter] = useState('');
  const [domainSearchStatus, setDomainSearchStatus] = useState('');
  const [domainResults, setDomainResults] = useState([]);
  const [domainSearching, setDomainSearching] = useState(false);
  const [domainCart, setDomainCart] = useState(() => {
    try { return JSON.parse(window.sessionStorage.getItem('professionalmail.domainCart') || '[]'); }
    catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState('');
  const [paypalNotice, setPaypalNotice] = useState('');
  const [paymentSelection, setPaymentSelection] = useState(null);
  const category = categories[categorySlug];
  const text = copy[language];
  const rotatingCopyParagraphs = category?.[language]?.copyParagraphs || [];
  const activeRotatingParagraph = rotatingCopyParagraphs[rotatingCopyIndex];
  const payLabel = language === 'fr' ? 'Payer' : 'Pay';
  const serviceText = language === 'fr' ? {
    personal: 'Offres personnelles', business: 'Offres Business', mailboxes: 'Boîtes mail', storage: 'Stockage',
    yearly: 'par an', choose: 'Choisir cette offre', quote: 'Demander un devis', loading: '…',
    noPlan: 'Les offres de ce service sont en cours de préparation. Contactez-nous pour en discuter.',
    custom: 'Sur demande', contact: 'wecare@africaventuregroup.com',
  } : {
    personal: 'Personal plans', business: 'Business plans', mailboxes: 'Mailboxes', storage: 'Storage',
    yearly: 'per year', choose: 'Choose this plan', quote: 'Request a quote', loading: '…',
    noPlan: 'Plans for this service are being prepared. Contact us to discuss your requirements.',
    custom: 'Upon request', contact: 'wecare@africaventuregroup.com',
  };

  async function startCheckout(path, sku, setLoading, setError, errorLabel) {
    if (!isAuthenticated) { onRequestLogin?.(); return; }
    setError(''); setLoading(sku);
    try {
      const token = window.sessionStorage.getItem('professionalmail.authToken');
      const response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Token ${token}` },
        body: JSON.stringify({ sku }),
      });
      const data = await response.json();
      if (!response.ok || !data.checkout_url) throw new Error(data.detail || errorLabel);
      window.location.assign(data.checkout_url);
    } catch (error) { setError(error.message || errorLabel); setLoading(''); }
  }

  async function startDomainPayment(domains) {
    if (!isAuthenticated) { onRequestLogin?.(); return; }
    setPaymentError(''); setPaymentLoading(true);
    try {
      const token = window.sessionStorage.getItem('professionalmail.authToken');
      const response = await fetch(`${API_BASE_URL}/api/domains/checkout/`, {
        method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Token ${token}` },
        body: JSON.stringify({ domains }),
      });
      const data = await response.json();
      if (!response.ok || !data.checkout_url) throw new Error(data.detail || (language === 'fr' ? 'Paiement impossible. Réessayez.' : 'Payment could not be started. Please try again.'));
      window.location.assign(data.checkout_url);
    } catch (error) { setPaymentError(error.message); setPaymentLoading(false); }
  }

  async function startPayPalPayment(purchaseType, payload = {}) {
    if (!isAuthenticated) { onRequestLogin?.(); return; }
    setPaypalNotice('');
    setCheckoutError('');
    setPaymentError('');
    const loadingKey = `paypal-${payload.sku || purchaseType}`;
    setCheckoutLoading(loadingKey);
    setPaymentLoading(true);
    try {
      const token = window.sessionStorage.getItem('professionalmail.authToken');
      const response = await fetch(`${API_BASE_URL}/api/billing/paypal/orders/`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Token ${token}` },
        body: JSON.stringify({ purchase_type: purchaseType, ...payload }),
      });
      const data = await readPayPalResponse(response, language);
      if (!response.ok || !data.approval_url) throw new Error(data.detail || (language === 'fr' ? 'Le paiement PayPal n’a pas pu démarrer.' : 'PayPal could not start the payment.'));
      window.location.assign(data.approval_url);
    } catch (error) {
      const message = error.message || (language === 'fr' ? 'Paiement impossible.' : 'Payment could not be started.');
      if (purchaseType === 'domain') setPaymentError(message);
      else setCheckoutError(message);
      setCheckoutLoading('');
      setPaymentLoading(false);
    }
  }

  function openPaymentSelector(saspay, paypal) {
    setPaymentSelection({ saspay, paypal });
  }

  function selectPaymentProvider(provider) {
    const selection = paymentSelection;
    setPaymentSelection(null);
    selection?.[provider]?.();
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('token');
    if (params.get('paypal') === 'cancelled') {
      setPaypalNotice(language === 'fr' ? 'Paiement PayPal annulé.' : 'PayPal payment was cancelled.');
      params.delete('paypal');
      const query = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
      return undefined;
    }
    if (params.get('paypal') !== 'return' || !orderId || !isAuthenticated) return undefined;
    let cancelled = false;
    const finishPayment = async () => {
      setPaypalNotice(language === 'fr' ? 'Confirmation du paiement PayPal…' : 'Confirming PayPal payment…');
      try {
        const token = window.sessionStorage.getItem('professionalmail.authToken');
        const response = await fetch(`${API_BASE_URL}/api/billing/paypal/capture/`, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Token ${token}` },
          body: JSON.stringify({ order_id: orderId }),
        });
        const data = await readPayPalResponse(response, language);
        if (!response.ok || data.status !== 'completed') throw new Error(data.detail || 'Payment confirmation failed.');
        if (!cancelled) setPaypalNotice(language === 'fr' ? 'Paiement PayPal confirmé. Contactez notre équipe pour la mise en service.' : 'PayPal payment confirmed. Contact our team to arrange service setup.');
      } catch (error) {
        if (!cancelled) setPaypalNotice(error.message || (language === 'fr' ? 'La confirmation du paiement a échoué.' : 'Payment confirmation failed.'));
      }
      if (!cancelled) {
        params.delete('paypal');
        params.delete('token');
        params.delete('PayerID');
        const query = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
      }
    };
    finishPayment();
    return () => { cancelled = true; };
  }, [isAuthenticated, language]);

  function addDomain(result) {
    setDomainCart((current) => {
      const next = current.some((item) => item.domain === result.domain) ? current : [...current, result];
      window.sessionStorage.setItem('professionalmail.domainCart', JSON.stringify(next));
      return next;
    });
  }

  function removeDomain(domain) {
    setDomainCart((current) => {
      const next = current.filter((item) => item.domain !== domain);
      window.sessionStorage.setItem('professionalmail.domainCart', JSON.stringify(next));
      return next;
    });
  }

  async function handleDomainSearch(event) {
    event.preventDefault();
    setDomainSearching(true); setDomainResults([]); setDomainSearchStatus('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/domains/search/`, {
        method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: domainName, extensions: selectedDomainExtensions }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || text.domainSearch.unavailable);
      setDomainResults(Array.isArray(data.results) ? data.results : []);
      if (!data.results?.length) setDomainSearchStatus(language === 'fr' ? 'Aucun résultat pour cette recherche.' : 'No results for this search.');
    } catch (error) { setDomainSearchStatus(error.message || text.domainSearch.unavailable); }
    finally { setDomainSearching(false); }
  }

  function toggleDomainExtension(extension) {
    setSelectedDomainExtensions((currentExtensions) => (
      currentExtensions.includes(extension)
        ? currentExtensions.filter((item) => item !== extension)
        : [...currentExtensions, extension]
    ));
    setDomainSearchStatus('');
  }

  useEffect(() => {
    if (categorySlug !== 'domain') return undefined;
    const controller = new AbortController();
    setDomainExtensionsLoading(true);
    setDomainExtensionsError('');
    setSelectedDomainExtensions([]);
    fetch(`${API_BASE_URL}/api/domains/tlds/`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.extensions) || !data.extensions.length) {
          throw new Error(data.detail || (language === 'fr'
            ? 'Impossible de charger les extensions de domaine.'
            : 'Could not load domain extensions.'));
        }
        return data.extensions;
      })
      .then((extensions) => {
        setDomainExtensions(extensions);
        setSelectedDomainExtensions(extensions);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setDomainExtensionsError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDomainExtensionsLoading(false);
      });
    return () => controller.abort();
  }, [categorySlug, language]);

  const filteredDomainExtensions = domainExtensions.filter((extension) => (
    extension.toLowerCase().includes(domainExtensionFilter.trim().toLowerCase())
  ));

  useEffect(() => {
    if (!category) {
      setLoading(false);
      return undefined;
    }

    if (['domain', 'email', 'websites'].includes(categorySlug)) {
      setOffers([]);
      setLoading(false);
      setError(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(false);
    const query = new URLSearchParams({ family: category.codes });

    fetch(`${API_BASE_URL}/api/catalogue/products/?${query.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Catalogue request failed (${response.status}).`);
        }
        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error('Catalogue response is invalid.');
        }
        return data.filter((offer) => offer.current_version);
      })
      .then(setOffers)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [category, categorySlug, reloadKey]);

  useEffect(() => {
    if (rotatingCopyParagraphs.length === 0) {
      return undefined;
    }

    let transitionTimeout;
    const intervalId = window.setInterval(() => {
      setRotatingCopyVisible(false);
      transitionTimeout = window.setTimeout(() => {
        setRotatingCopyIndex((currentIndex) => (
          (currentIndex + 1) % rotatingCopyParagraphs.length
        ));
        setRotatingCopyVisible(true);
      }, 350);
    }, 9000);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(transitionTimeout);
    };
  }, [rotatingCopyParagraphs.length]);

  useEffect(() => {
    setRotatingCopyIndex(0);
    setRotatingCopyVisible(true);
  }, [categorySlug, language]);

  if (!category) {
    return (
      <section className="public-offers-page">
        <div className="public-offers-container">
          <button className="public-offers-back" type="button" onClick={onBack}>
            <FiArrowLeft aria-hidden="true" /> {text.back}
          </button>
          <div className="public-offers-state" role="alert">
            <h1>{text.notFound}</h1>
          </div>
        </div>
      </section>
    );
  }

  const CategoryIcon = category.icon;

  return (
    <section className="public-offers-page">
      <div className="public-offers-container">
        <button className="public-offers-back" type="button" onClick={onBack}>
          <FiArrowLeft aria-hidden="true" /> {text.back}
        </button>

        <header className="public-offers-heading">
          <div className="public-offers-title">
          <span className="public-offers-icon" aria-hidden="true"><CategoryIcon /></span>
            <div>
              <p className="public-offers-eyebrow">{category[language].eyebrow}</p>
              <h1>{category[language].title}</h1>
            </div>
          </div>
          <p className="public-offers-intro">{category[language].intro}</p>
        </header>

        {activeRotatingParagraph && (
          <div
            className={`public-offers-rotating-copy${rotatingCopyVisible ? '' : ' is-hidden'}`}
            aria-live="polite"
            aria-atomic="true"
          >
            <p>{activeRotatingParagraph}</p>
          </div>
        )}

        {categorySlug === 'domain' && (
          <form
            className="domain-search"
            aria-label={text.domainSearch.formLabel}
            onSubmit={handleDomainSearch}
          >
            <div className="domain-search-heading">
              <div><h2>{text.domainSearch.title}</h2><p><strong>{text.domainSearch.description}</strong></p></div>
              <button className="domain-cart-trigger" type="button" onClick={() => setCartOpen(true)}>
                {language === 'fr' ? 'Panier' : 'Cart'} ({domainCart.length})
              </button>
            </div>
            <label className="domain-search-name">
              <span>{text.domainSearch.nameLabel}</span>
              <input
                type="text"
                value={domainName}
                onChange={(event) => {
                  setDomainName(event.target.value);
                  setDomainSearchStatus('');
                }}
                placeholder={text.domainSearch.namePlaceholder}
                autoComplete="url"
                required
              />
            </label>
            <fieldset className="domain-search-extensions">
              <legend>{text.domainSearch.extensionsLabel}</legend>
              {domainExtensionsLoading && <p className="domain-extension-state" role="status">{language === 'fr' ? 'Chargement des extensions…' : 'Loading extensions…'}</p>}
              {domainExtensionsError && <p className="domain-extension-state is-error" role="alert">{domainExtensionsError}</p>}
              {!domainExtensionsLoading && !domainExtensionsError && <>
              <div className="domain-search-extension-toolbar">
                <label className="domain-search-extension-filter">
                  <span>{language === 'fr' ? 'Filtrer les extensions' : 'Filter extensions'}</span>
                  <input type="search" value={domainExtensionFilter} onChange={(event) => setDomainExtensionFilter(event.target.value)} placeholder={language === 'fr' ? 'Rechercher une extension' : 'Search extensions'} />
                </label>
                <div className="domain-search-extension-actions">
                  <button type="button" onClick={() => setSelectedDomainExtensions(domainExtensions)} disabled={domainSearching || selectedDomainExtensions.length === domainExtensions.length}>{language === 'fr' ? 'Tout sélectionner' : 'Select all'}</button>
                  <button type="button" onClick={() => setSelectedDomainExtensions([])} disabled={domainSearching || selectedDomainExtensions.length === 0}>{language === 'fr' ? 'Tout désélectionner' : 'Clear selection'}</button>
                </div>
              </div>
              <p className="domain-search-extension-count">{language === 'fr' ? `${selectedDomainExtensions.length} sur ${domainExtensions.length} extensions sélectionnées` : `${selectedDomainExtensions.length} of ${domainExtensions.length} extensions selected`}</p>
              <div className="domain-search-extension-list">
                {filteredDomainExtensions.map((extension) => (
                  <label className="domain-search-extension" key={extension}>
                    <input
                      type="checkbox"
                      checked={selectedDomainExtensions.includes(extension)}
                      onChange={() => toggleDomainExtension(extension)}
                    />
                    <span>{extension}</span>
                  </label>
                ))}
                {!filteredDomainExtensions.length && <p className="domain-extension-state">{language === 'fr' ? 'Aucune extension ne correspond.' : 'No extensions match this filter.'}</p>}
              </div>
              </>}
            </fieldset>
            <button
              className="domain-search-submit"
              type="submit"
              disabled={selectedDomainExtensions.length === 0 || domainSearching || domainExtensionsLoading || Boolean(domainExtensionsError)}
            >
              {domainSearching ? (language === 'fr' ? 'Recherche…' : 'Searching…') : text.domainSearch.submit}
              <span className={domainSearching ? 'domain-search-spinner' : ''} aria-hidden="true">
                {domainSearching ? '' : '⌕'}
              </span>
            </button>
            {domainSearchStatus && (
              <p className="domain-search-status" role="status">
                {domainSearchStatus}
              </p>
            )}
          </form>
        )}

        {paypalNotice && <p className="paypal-payment-notice" role="status">{paypalNotice}</p>}
        {categorySlug === 'domain' && paymentError && <p className="domain-payment-error" role="alert">{paymentError}</p>}
        {categorySlug === 'domain' && domainResults.length > 0 && <div className="domain-search-results" aria-live="polite">
          {domainResults.map((result) => <article className="domain-result" key={result.domain}>
            <div className="domain-result-identity"><h3>{result.domain}</h3><span className={`domain-result-status ${result.available ? 'is-available' : 'is-unavailable'}`}>
              {result.available ? (language === 'fr' ? 'Disponible' : 'Available') : (language === 'fr' ? 'Indisponible' : 'Unavailable')}
            </span></div>
            {result.available && <>
              <dl className="domain-result-pricing"><div><dt>{language === 'fr' ? 'Enregistrement' : 'Registration'}</dt><dd>{result.price ? formatPrice(Number(result.price) * 1.15, language, result.currency || 'USD') : '—'}{result.years ? ` / ${result.years} ${language === 'fr' ? 'an(s)' : 'year(s)'}` : ''}</dd></div>
                <div><dt>{language === 'fr' ? 'Renouvellement' : 'Renewal'}</dt><dd>{result.renewalPrice ? formatPrice(Number(result.renewalPrice) * 1.15, language, result.currency || 'USD') : '—'}</dd></div></dl>
              {result.price && <div className="domain-result-actions"><button className="domain-result-add" type="button" onClick={() => addDomain(result)} disabled={domainCart.some((item) => item.domain === result.domain)}>{domainCart.some((item) => item.domain === result.domain) ? (language === 'fr' ? 'Dans le panier' : 'In cart') : (language === 'fr' ? 'Ajouter au panier' : 'Add to cart')}</button>
                <button className="domain-result-pay" type="button" onClick={() => openPaymentSelector(
                  () => startDomainPayment([result.domain]),
                  () => startPayPalPayment('domain', { domains: [result.domain] }),
                )} disabled={paymentLoading}>{payLabel}</button></div>}
            </>}
          </article>)}
        </div>}
        {categorySlug === 'domain' && <div className={`domain-cart-overlay${cartOpen ? ' is-open' : ''}`} aria-hidden={!cartOpen}>
          <button type="button" className="domain-cart-backdrop" aria-label="Close cart" onClick={() => setCartOpen(false)} />
          <aside className="domain-cart-panel" role="dialog" aria-modal={cartOpen} aria-label={language === 'fr' ? 'Panier de domaines' : 'Domain cart'}>
            <header className="domain-cart-header"><h2>{language === 'fr' ? 'Votre panier de domaines' : 'Your domain cart'}</h2><button type="button" onClick={() => setCartOpen(false)} aria-label="Close"><FiX aria-hidden="true" /></button></header>
            {!domainCart.length ? <p className="domain-cart-empty">{language === 'fr' ? 'Votre panier est vide.' : 'Your cart is empty.'}</p> : <>
              <div className="domain-cart-items">{domainCart.map((item) => <article className="domain-cart-item" key={item.domain}>
                <div className="domain-cart-item-heading"><h3>{item.domain}</h3><button type="button" onClick={() => removeDomain(item.domain)}>{language === 'fr' ? 'Retirer' : 'Remove'}</button></div>
                <p><span>{language === 'fr' ? 'Enregistrement' : 'Registration'}</span><strong>{formatPrice(Number(item.price) * 1.15, language, item.currency || 'USD')}</strong></p>
                <p><span>{language === 'fr' ? 'Renouvellement' : 'Renewal'}</span><strong>{item.renewalPrice ? formatPrice(Number(item.renewalPrice) * 1.15, language, item.currency || 'USD') : '—'}</strong></p>
              </article>)}</div>
              <footer className="domain-cart-footer"><p>{language === 'fr' ? 'Le tarif et la disponibilité seront revérifiés avant paiement.' : 'Price and availability are checked again before payment.'}</p>
                <button className="domain-cart-pay" type="button" onClick={() => openPaymentSelector(
                  () => startDomainPayment(domainCart.map((item) => item.domain)),
                  () => startPayPalPayment('domain', { domains: domainCart.map((item) => item.domain) }),
                )} disabled={paymentLoading}>{paymentLoading ? '…' : payLabel}</button>
              </footer></>}
          </aside>
        </div>}

        {categorySlug === 'email' && <div className="email-plan-catalogue">
          {new URLSearchParams(window.location.search).get('payment') === 'return' && <p className="email-plan-notice">{language === 'fr' ? 'Paiement retourné : la transaction doit être vérifiée avant l’activation du service.' : 'Returned from checkout. Payment must be verified before the service is activated.'}</p>}
          {checkoutError && <p className="email-plan-error" role="alert">{checkoutError}</p>}
          {['personal', 'business'].map((audience) => <section className="email-plan-section" key={audience}><h2>{audience === 'personal' ? serviceText.personal : serviceText.business}</h2><div className="email-plans-grid">
            {EMAIL_PLANS.filter((plan) => plan.audience === audience).map((plan) => <article className="email-plan-card" key={plan.sku}><span className="email-plan-sku">{plan.sku}</span><h3>{language === 'fr' ? (plan.nameFr || plan.name) : plan.name}</h3><div className="email-plan-price">{plan.price === null ? <strong>{serviceText.custom}</strong> : <><strong>{new Intl.NumberFormat(language === 'en' ? 'en-US' : 'fr-FR').format(plan.price)} XAF</strong><span>/ {serviceText.yearly}</span></>}</div><dl>
              <div><dt>{serviceText.mailboxes}</dt><dd>{language === 'fr' ? (plan.mailboxesFr || plan.mailboxes) : plan.mailboxes}</dd></div><div><dt>{serviceText.storage}</dt><dd>{language === 'fr' ? plan.storageFr : plan.storage}</dd></div>
            </dl>{plan.price === null ? <a className="email-plan-button" href={`mailto:${serviceText.contact}?subject=${encodeURIComponent(`${language === 'fr' ? 'Demande de devis' : 'Quote request'}: ${plan.name}`)}`}>{serviceText.quote}</a> : <button className="email-plan-button" type="button" disabled={Boolean(checkoutLoading)} onClick={() => openPaymentSelector(
              () => startCheckout('/api/billing/email/checkout/', plan.sku, setCheckoutLoading, setCheckoutError, language === 'fr' ? 'Paiement impossible.' : 'Payment could not be started.'),
              () => startPayPalPayment('email', { sku: plan.sku }),
            )}>{checkoutLoading === plan.sku || checkoutLoading === `paypal-${plan.sku}` ? serviceText.loading : payLabel}</button>}</article>)}
          </div></section>)}
          <p className="email-plan-footnote">
            <span>{language === 'fr' ? '* Selon les limites techniques et les conditions de l’offre.' : '* Subject to technical limits and the plan terms.'}</span>{' '}
            <strong>{language === 'fr' ? 'Chaque Go supplémentaire est facturé à 2 500 FCFA par an.' : 'Each additional GB is charged CFA 2,500 per year.'}</strong>
          </p>
        </div>}

        {categorySlug === 'websites' && <div className="hosting-plan-catalogue"><h2 className="website-plan-heading">{language === 'fr' ? 'Offres de services web' : 'Website service packages'}</h2>{checkoutError && <p className="hosting-plan-error" role="alert">{checkoutError}</p>}<div className="hosting-plans-grid">
          {WEBSITE_PLANS.map((plan) => <article className="hosting-plan-card" key={plan.sku}><span className="hosting-plan-family">WEBSITE SERVICE</span><h3>{language === 'fr' ? plan.nameFr : plan.name}</h3><div className="hosting-plan-price"><strong>{plan.fixed ? `${new Intl.NumberFormat(language === 'en' ? 'en-US' : 'fr-FR').format(plan.price)} XAF` : serviceText.custom}</strong></div><p className="website-plan-delivery">{language === 'fr' ? plan.deliveryFr : plan.delivery}</p>
            {plan.fixed ? <button className="hosting-plan-button" type="button" disabled={Boolean(checkoutLoading)} onClick={() => openPaymentSelector(
              () => startCheckout('/api/billing/website/checkout/', plan.sku, setCheckoutLoading, setCheckoutError, language === 'fr' ? 'Paiement impossible.' : 'Payment could not be started.'),
              () => startPayPalPayment('website', { sku: plan.sku }),
            )}>{checkoutLoading === plan.sku || checkoutLoading === `paypal-${plan.sku}` ? serviceText.loading : payLabel}</button> : <a className="hosting-plan-button" href={`mailto:${serviceText.contact}?subject=${encodeURIComponent(`${language === 'fr' ? 'Demande' : 'Request'}: ${plan.name}`)}`}>{serviceText.quote}</a>}
          </article>)}
        </div></div>}

        {categorySlug === 'hosting-vps' && <div className="hosting-plan-catalogue">
          <p className="hosting-plan-benchmark">{language === 'fr'
            ? 'Tarifs publics CleanDev observés, présentés à titre de référence. Les coûts fournisseur et les tarifs de vente ProfessionalMail doivent être approuvés séparément.'
            : 'Observed CleanDev public prices, shown as benchmarks for comparison. Supplier costs and ProfessionalMail retail prices require separate approval.'}</p>
          {checkoutError && <p className="hosting-plan-error" role="alert">{checkoutError}</p>}
          {['hosting', 'vps'].map((group) => <section className="hosting-plan-section" key={group}>
            <h2>{group === 'hosting' ? (language === 'fr' ? 'Hébergement web' : 'Web hosting') : 'VPS'}</h2>
            <div className="hosting-plans-grid">
              {HOSTING_VPS_BENCHMARKS.filter((plan) => plan.group === group).map((plan) => <article className="hosting-plan-card" key={plan.name}>
                <span className="hosting-plan-family">{group === 'hosting' ? 'EKO HOSTING' : 'EKO VPS'}</span>
                <h3>{plan.name}</h3>
                <div className="hosting-plan-price"><strong>{new Intl.NumberFormat(language === 'en' ? 'en-US' : 'fr-FR').format(plan.price)} XAF</strong><span>/ {plan.term === 'annual' ? (language === 'fr' ? 'par an' : 'per year') : (language === 'fr' ? 'par mois' : 'per month')}</span></div>
                <dl>{plan.resources.map(([label, value]) => <div key={label}><dt>{language === 'fr' ? ({ Sites: 'Sites', Storage: 'Stockage', 'CPU cores': 'Cœurs CPU', RAM: 'Mémoire', SSD: 'SSD' })[label] : label}</dt><dd>{language === 'fr' ? value.replace('GB', 'Go') : value}</dd></div>)}</dl>
                <button className="hosting-plan-button" type="button" disabled={Boolean(checkoutLoading)} onClick={() => openPaymentSelector(
                  () => startCheckout('/api/billing/hosting/checkout/', plan.sku, setCheckoutLoading, setCheckoutError, language === 'fr' ? 'Le paiement n’a pas pu démarrer.' : 'Payment could not be started.'),
                  () => startPayPalPayment('hosting', { sku: plan.sku }),
                )}>{checkoutLoading === plan.sku || checkoutLoading === `paypal-${plan.sku}` ? serviceText.loading : payLabel}</button>
              </article>)}
            </div>
          </section>)}
        </div>}

        {categorySlug !== 'domain' && categorySlug !== 'websites' && (
          <div className="public-offers-meta">
            <span>{categorySlug === 'email' ? (language === 'fr' ? 'Facturation annuelle' : 'Annual billing') : categorySlug === 'hosting-vps' ? (language === 'fr' ? 'Tarifs publics de référence' : 'Public benchmark prices') : text.priceIntro}</span>
            <span>XAF</span>
          </div>
        )}

        {!['domain', 'email', 'websites', 'hosting-vps'].includes(categorySlug) && loading && (
          <div className="public-offers-state" role="status">{text.loading}</div>
        )}

        {!['domain', 'email', 'websites', 'hosting-vps'].includes(categorySlug) && !loading && error && (
          <div className="public-offers-state public-offers-error" role="alert">
            <h2>{text.errorTitle}</h2>
            <p>{text.errorText}</p>
            <button type="button" onClick={() => setReloadKey((key) => key + 1)}>
              {text.retry}
            </button>
          </div>
        )}

        {!['domain', 'email', 'websites', 'hosting-vps'].includes(categorySlug) && !loading && !error && offers.length === 0 && (
          <div className="public-offers-state">
            <span className="public-offers-empty-icon" aria-hidden="true"><FiStar /></span>
            <h2>{text.emptyTitle}</h2>
            <p>{text.emptyText}</p>
          </div>
        )}

        {!['domain', 'email', 'websites'].includes(categorySlug) && !loading && !error && offers.length > 0 && (
          <div className="public-offers-grid">
            {offers.map((offer) => {
              const version = offer.current_version;
              return (
                <article className="public-offer-card" key={offer.id}>
                  <div className="public-offer-family">
                    {language === 'en' ? offer.family.name_en : offer.family.name_fr}
                  </div>
                  <h2>{getLocalizedValue(offer, 'name', language)}</h2>
                  <p className="public-offer-description">
                    {getLocalizedValue(offer, 'description', language) || text.noDescription}
                  </p>
                  <div className="public-offer-price">
                    <strong>{formatPrice(version.price, language, version.currency)}</strong>
                    <span>{text[version.billing_term] || ''}</span>
                  </div>
                  <div className="public-offer-pricing-details">
                    <p>
                      <span>{text.setup}</span>
                      <strong>{formatPrice(version.setup_fee, language, version.currency)}</strong>
                    </p>
                    <p>
                      <span>{text.renewal}</span>
                      <strong>
                        {formatPrice(version.renewal_price, language, version.currency)}{' '}
                        {text[version.billing_term] || ''}
                      </strong>
                    </p>
                  </div>
                  <p className="public-offer-tax">
                    {version.tax_included ? text.taxIncluded : text.taxExcluded}
                  </p>
                  <OfferEntitlements entitlements={version.entitlements} text={text} />
                  <button
                    className="public-offer-select"
                    type="button"
                    onClick={() => onChooseOffer(offer, category.codes)}
                  >
                    {isAuthenticated ? text.select : text.signIn}
                    <span aria-hidden="true"><FiArrowUpRight /></span>
                  </button>
                </article>
              );
            })}
          </div>
        )}

        <p className="public-offers-contact">
          {text.contact}{' '}
          <a href="mailto:wecare@africaventuregroup.com">{text.contactLink}</a>
        </p>
      </div>
      {paymentSelection && (
        <PaymentMethodDialog
          language={language}
          onClose={() => setPaymentSelection(null)}
          onSelectSasPay={() => selectPaymentProvider('saspay')}
          onSelectPayPal={() => selectPaymentProvider('paypal')}
        />
      )}
    </section>
  );
}

export default OffersPage;
