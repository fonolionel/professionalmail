import { Fragment, useCallback, useEffect, useState } from 'react';
import { FiArrowUpRight, FiUsers, FiX } from 'react-icons/fi';
import './AdminDashboard.css';

import { API_BASE_URL } from '../config';
const TOKEN_KEY = 'professionalmail.authToken';

async function fetchAdminData(path, options = {}) {
  const token = window.sessionStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Token ${token}`,
      ...options.headers,
    },
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const detail = typeof data?.detail === 'string'
      ? data.detail
      : Object.values(data || {}).flat().filter((value) => typeof value === 'string').join(' ');
    throw new Error(detail || `Request failed (${response.status}).`);
  }
  return data;
}

function MonthlyUsersChart({ months, english }) {
  const highestCount = Math.max(1, ...months.map((month) => month.count));
  const chartHeight = 150;
  const chartWidth = 580;
  const step = chartWidth / Math.max(months.length, 1);
  const barWidth = Math.min(42, step * 0.48);

  return (
    <div className="admin-chart-wrap">
      <svg
        className="admin-user-chart"
        viewBox={`0 0 ${chartWidth} 190`}
        role="img"
        aria-label={english ? 'New users by month' : 'Nouveaux utilisateurs par mois'}
      >
        {[0, 1, 2, 3].map((line) => {
          const y = 12 + line * (chartHeight / 3);
          return (
            <line
              key={line}
              x1="0"
              y1={y}
              x2={chartWidth}
              y2={y}
              className="admin-chart-grid"
            />
          );
        })}
        {months.map((month, index) => {
          const height = month.count ? Math.max(7, (month.count / highestCount) * chartHeight) : 3;
          const x = step * index + (step - barWidth) / 2;
          const y = chartHeight + 12 - height;
          return (
            <g key={month.month}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx="8"
                fill={`url(#adminBar${index})`}
              />
              <text x={x + barWidth / 2} y="181" textAnchor="middle" className="admin-chart-label">
                {month.label}
              </text>
              <text x={x + barWidth / 2} y={Math.max(22, y - 8)} textAnchor="middle" className="admin-chart-value">
                {month.count}
              </text>
            </g>
          );
        })}
        <defs>
          {months.map((month, index) => (
            <linearGradient key={month.month} id={`adminBar${index}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={index % 2 ? '#b7d954' : '#168264'} />
              <stop offset="100%" stopColor={index % 2 ? '#e5f3ad' : '#79c5a6'} />
            </linearGradient>
          ))}
        </defs>
      </svg>
    </div>
  );
}

function AdminDashboard({ user, language }) {
  const [dashboard, setDashboard] = useState(null);
  const [families, setFamilies] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [familyFormOpen, setFamilyFormOpen] = useState(false);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [editProductForm, setEditProductForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [familyForm, setFamilyForm] = useState({ code: '', name_fr: '', name_en: '' });
  const [productForm, setProductForm] = useState({
    sku: '',
    family_id: '',
    name_fr: '',
    name_en: '',
    price: '',
    renewal_price: '',
    billing_term: 'annual',
  });
  const english = language === 'en';

  const copy = english
    ? {
        eyebrow: 'YOUR BUSINESS AT A GLANCE',
        title: 'Admin dashboard',
        subtitle: 'A clear view of your customers, catalogue and growth.',
        overview: 'Overview',
        services: 'Services',
        customers: 'Customers',
        totalUsers: 'Total users',
        newUsers: 'New this month',
        organizations: 'Organizations',
        liveServices: 'Published services',
        usersChart: 'Customer growth',
        sixMonths: 'Last six months',
        catalogue: 'Catalogue',
        products: 'Products',
        published: 'Published',
        drafts: 'Drafts',
        billing: 'Billing & subscriptions',
        billingUnavailable: 'Payment and subscription records are not configured yet.',
        recentCustomers: 'Recent customers',
        viewAll: 'View customers',
        customer: 'Customer',
        joined: 'Joined',
        serviceManagement: 'Manage your services',
        serviceDescription: 'Create service categories and offers for your public catalogue.',
        addService: 'Add a service',
        addFamily: 'Add a category',
        manageInDjango: 'Advanced catalogue settings',
        service: 'Service',
        category: 'Category',
        price: 'First term price (XAF)',
        renewalPrice: 'Renewal price (XAF)',
        billingTerm: 'Billing term',
        status: 'Status',
        actions: 'Actions',
        active: 'Published',
        draft: 'Draft',
        publish: 'Publish',
        unpublish: 'Unpublish',
        approveAndPublish: 'Approve & publish',
        successApproved: 'Price approved and service published.',
        modify: 'Modify',
        saveChanges: 'Save changes',
        successModified: 'Service changes saved.',
        initialPrice: 'Initial price',
        annual: 'annually',
        monthly: 'monthly',
        delete: 'Delete',
        reviewPrice: 'Review pricing',
        noServices: 'No services yet. Add your first service to get started.',
        noFamilies: 'Create a category before adding a service.',
        code: 'Category code',
        frenchName: 'Name in French',
        englishName: 'Name in English',
        sku: 'Service SKU',
        chooseCategory: 'Choose a category',
        cancel: 'Cancel',
        saveCategory: 'Create category',
        saveService: 'Create service',
        loading: 'Loading dashboard…',
        retry: 'Try again',
        dashboardError: 'The dashboard could not be loaded.',
        errorTitle: 'Something went wrong',
        successCategory: 'Category created.',
        successService: 'Service created.',
        successUpdated: 'Service updated.',
        successDeleted: 'Service deleted.',
        greeting: 'Welcome back',
        account: 'Administrator',
        paymentStatus: 'Payments',
        subscriptionStatus: 'Subscriptions',
        unavailable: 'Not configured',
      }
    : {
        eyebrow: 'VOTRE ACTIVITÉ EN UN COUP D’ŒIL',
        title: 'Tableau de bord admin',
        subtitle: 'Suivez vos clients, votre catalogue et votre croissance.',
        overview: 'Vue d’ensemble',
        services: 'Services',
        customers: 'Clients',
        totalUsers: 'Utilisateurs',
        newUsers: 'Nouveaux ce mois',
        organizations: 'Organisations',
        liveServices: 'Services publiés',
        usersChart: 'Croissance des clients',
        sixMonths: 'Six derniers mois',
        catalogue: 'Catalogue',
        products: 'Services',
        published: 'Publiés',
        drafts: 'Brouillons',
        billing: 'Paiements & abonnements',
        billingUnavailable: 'Les données de paiement et d’abonnement ne sont pas encore configurées.',
        recentCustomers: 'Clients récents',
        viewAll: 'Voir les clients',
        customer: 'Client',
        joined: 'Inscription',
        serviceManagement: 'Gérer vos services',
        serviceDescription: 'Créez des catégories et des offres dans votre catalogue public.',
        addService: 'Ajouter un service',
        addFamily: 'Ajouter une catégorie',
        manageInDjango: 'Paramètres avancés du catalogue',
        service: 'Service',
        category: 'Catégorie',
        price: 'Prix initial (XAF)',
        renewalPrice: 'Prix de renouvellement (XAF)',
        billingTerm: 'Périodicité',
        status: 'Statut',
        actions: 'Actions',
        active: 'Publié',
        draft: 'Brouillon',
        publish: 'Publier',
        unpublish: 'Dépublier',
        approveAndPublish: 'Valider et publier',
        successApproved: 'Tarif validé et service publié.',
        modify: 'Modifier',
        saveChanges: 'Enregistrer',
        successModified: 'Modifications enregistrées.',
        initialPrice: 'Prix initial',
        annual: 'par an',
        monthly: 'par mois',
        delete: 'Supprimer',
        reviewPrice: 'Valider le tarif',
        noServices: 'Aucun service. Ajoutez votre premier service pour commencer.',
        noFamilies: 'Créez une catégorie avant d’ajouter un service.',
        code: 'Code de catégorie',
        frenchName: 'Nom en français',
        englishName: 'Nom en anglais',
        sku: 'SKU du service',
        chooseCategory: 'Choisir une catégorie',
        cancel: 'Annuler',
        saveCategory: 'Créer la catégorie',
        saveService: 'Créer le service',
        loading: 'Chargement du tableau de bord…',
        retry: 'Réessayer',
        dashboardError: 'Le tableau de bord n’a pas pu être chargé.',
        errorTitle: 'Une erreur est survenue',
        successCategory: 'Catégorie créée.',
        successService: 'Service créé.',
        successUpdated: 'Service mis à jour.',
        successDeleted: 'Service supprimé.',
        greeting: 'Bienvenue',
        account: 'Administrateur',
        paymentStatus: 'Paiements',
        subscriptionStatus: 'Abonnements',
        unavailable: 'Non configuré',
      };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stats, categoryList, productList] = await Promise.all([
        fetchAdminData('/api/accounts/admin/dashboard/'),
        fetchAdminData('/api/catalogue/admin/families/'),
        fetchAdminData('/api/catalogue/admin/products/'),
      ]);
      setDashboard(stats);
      setFamilies(categoryList);
      setProducts(productList);
    } catch (requestError) {
      setError(requestError.message || copy.dashboardError);
    } finally {
      setLoading(false);
    }
  }, [copy.dashboardError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitFamily = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await fetchAdminData('/api/catalogue/admin/families/', {
        method: 'POST',
        body: JSON.stringify(familyForm),
      });
      setFamilyForm({ code: '', name_fr: '', name_en: '' });
      setFamilyFormOpen(false);
      setNotice(copy.successCategory);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await fetchAdminData('/api/catalogue/admin/products/', {
        method: 'POST',
        body: JSON.stringify(productForm),
      });
      setProductForm({
        sku: '',
        family_id: '',
        name_fr: '',
        name_en: '',
        price: '',
        renewal_price: '',
        billing_term: 'annual',
      });
      setProductFormOpen(false);
      setNotice(copy.successService);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const updateProduct = async (product, changes, successMessage) => {
    setError('');
    setNotice('');
    try {
      await fetchAdminData(`/api/catalogue/admin/products/${product.id}/`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      });
      setNotice(successMessage);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const startEditingProduct = (product) => {
    setEditingProductId(product.id);
    setEditProductForm({
      sku: product.sku,
      family_id: String(product.family_id),
      name_fr: product.name_fr,
      name_en: product.name_en,
      price: product.latest_version_price || '',
      renewal_price: product.latest_version_renewal_price || '',
      billing_term: product.latest_version_billing_term || 'annual',
    });
    setError('');
    setNotice('');
  };

  const submitProductEdit = async (event, product) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await fetchAdminData(`/api/catalogue/admin/products/${product.id}/`, {
        method: 'PATCH',
        body: JSON.stringify(editProductForm),
      });
      setEditingProductId(null);
      setEditProductForm(null);
      setNotice(copy.successModified);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const formatPrice = (value) => (
    value
      ? `${new Intl.NumberFormat(english ? 'en' : 'fr').format(Number(value))} XAF`
      : '—'
  );

  const approveAndPublish = async (product) => {
    setError('');
    setNotice('');
    try {
      await fetchAdminData(`/api/catalogue/admin/products/${product.id}/approve/`, {
        method: 'POST',
      });
      setNotice(copy.successApproved);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(english ? `Delete ${product.name_en}?` : `Supprimer ${product.name_fr} ?`)) {
      return;
    }
    setError('');
    setNotice('');
    try {
      await fetchAdminData(`/api/catalogue/admin/products/${product.id}/`, {
        method: 'DELETE',
      });
      setNotice(copy.successDeleted);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const openProductForm = () => {
    setProductFormOpen(true);
    setFamilyFormOpen(false);
    setActiveTab('services');
  };

  const openFamilyForm = () => {
    setFamilyFormOpen(true);
    setProductFormOpen(false);
    setActiveTab('services');
  };

  const formattedDate = (date) => new Intl.DateTimeFormat(english ? 'en' : 'fr', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));

  if (loading && !dashboard) {
    return <div className="admin-loading" role="status">{copy.loading}</div>;
  }

  if (!dashboard) {
    return (
      <section className="admin-dashboard">
        <div className="admin-error-state">
          <span className="admin-error-icon" aria-hidden="true">!</span>
          <h1>{copy.errorTitle}</h1>
          <p role="alert">{error || copy.dashboardError}</p>
          <button type="button" className="admin-primary-button" onClick={loadData}>{copy.retry}</button>
        </div>
      </section>
    );
  }

  const productShare = dashboard.catalogue.products
    ? Math.round((dashboard.catalogue.published_products / dashboard.catalogue.products) * 100)
    : 0;
  const recentUsers = dashboard.users.recent || [];
  const displayName = user.first_name || user.email;

  return (
    <section className="admin-dashboard">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">{copy.eyebrow}</p>
          <h1>{copy.title}</h1>
          <p className="admin-page-subtitle">{copy.subtitle}</p>
        </div>
        <div className="admin-profile-pill">
          <span className="admin-avatar">{displayName.charAt(0).toUpperCase()}</span>
          <span><small>{copy.greeting}</small><strong>{displayName}</strong></span>
          <span className="admin-role-badge">{copy.account}</span>
        </div>
      </div>

      <div className="admin-tabs" role="tablist" aria-label={copy.title}>
        {[
          ['overview', copy.overview],
          ['services', copy.services],
          ['customers', copy.customers],
        ].map(([tab, label]) => (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={activeTab === tab ? 'is-active' : ''}
            key={tab}
            onClick={() => setActiveTab(tab)}
          >
            {label}
          </button>
        ))}
        <span className="admin-updated-label">{new Date().toLocaleDateString(english ? 'en' : 'fr')}</span>
      </div>

      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}

      {activeTab === 'overview' && (
        <>
          <div className="admin-metric-grid">
            <article className="admin-metric-card metric-green">
              <div className="admin-metric-icon" aria-hidden="true"><FiUsers /></div>
              <p>{copy.totalUsers}</p>
              <strong>{dashboard.users.total.toLocaleString()}</strong>
              <span>+{dashboard.users.new_this_month} {copy.newUsers.toLowerCase()}</span>
              <div className="metric-sparkline spark-green" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
            </article>
            <article className="admin-metric-card metric-lime">
              <div className="admin-metric-icon" aria-hidden="true">✦</div>
              <p>{copy.newUsers}</p>
              <strong>{dashboard.users.new_this_month.toLocaleString()}</strong>
              <span>{copy.sixMonths}</span>
              <div className="metric-sparkline spark-lime" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
            </article>
            <article className="admin-metric-card metric-peach">
              <div className="admin-metric-icon" aria-hidden="true">⌂</div>
              <p>{copy.organizations}</p>
              <strong>{dashboard.organizations.toLocaleString()}</strong>
              <span>{copy.account}</span>
              <div className="metric-sparkline spark-peach" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
            </article>
            <article className="admin-metric-card metric-blue">
              <div className="admin-metric-icon" aria-hidden="true">◈</div>
              <p>{copy.liveServices}</p>
              <strong>{dashboard.catalogue.published_products.toLocaleString()}</strong>
              <span>{dashboard.catalogue.products} {copy.products.toLowerCase()}</span>
              <div className="metric-sparkline spark-blue" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
            </article>
          </div>

          <div className="admin-overview-grid">
            <article className="admin-panel admin-growth-panel">
              <div className="admin-panel-heading">
                <div><h2>{copy.usersChart}</h2><p>{copy.sixMonths}</p></div>
                <span className="admin-chart-key"><i /> {copy.customers}</span>
              </div>
              <MonthlyUsersChart months={dashboard.users.monthly} english={english} />
            </article>
            <article className="admin-panel admin-catalogue-panel">
              <div className="admin-panel-heading">
                <div><h2>{copy.catalogue}</h2><p>{dashboard.catalogue.products} {copy.products.toLowerCase()}</p></div>
                <span className="admin-category-icon" aria-hidden="true">◉</span>
              </div>
              <div className="admin-donut-wrap">
                <div
                  className="admin-donut"
                  role="img"
                  aria-label={`${dashboard.catalogue.published_products} ${copy.published.toLowerCase()}, ${dashboard.catalogue.draft_products} ${copy.drafts.toLowerCase()}`}
                  style={{ '--published-share': `${productShare}%` }}
                >
                  <div><strong>{dashboard.catalogue.products}</strong><span>{copy.products}</span></div>
                </div>
                <div className="admin-donut-legend">
                  <div><i className="legend-published" /><span>{copy.published}</span><strong>{dashboard.catalogue.published_products}</strong></div>
                  <div><i className="legend-draft" /><span>{copy.drafts}</span><strong>{dashboard.catalogue.draft_products}</strong></div>
                  <div><i className="legend-family" /><span>{copy.category}</span><strong>{dashboard.catalogue.families}</strong></div>
                </div>
              </div>
            </article>
          </div>

          <div className="admin-overview-grid admin-bottom-grid">
            <article className="admin-panel admin-recent-panel">
              <div className="admin-panel-heading">
                <div><h2>{copy.recentCustomers}</h2><p>{dashboard.users.total} {copy.customers.toLowerCase()}</p></div>
                <button type="button" className="admin-text-button" onClick={() => setActiveTab('customers')}>{copy.viewAll} <span><FiArrowUpRight /></span></button>
              </div>
              <CustomerTable users={recentUsers} copy={copy} english={english} formattedDate={formattedDate} />
            </article>
            <article className="admin-panel admin-billing-panel">
              <div className="admin-panel-heading">
                <div><h2>{copy.billing}</h2><p>{copy.billingUnavailable}</p></div>
                <span className="billing-icon" aria-hidden="true">◌</span>
              </div>
              <div className="admin-unavailable-grid">
                <div><span>{copy.paymentStatus}</span><strong>{copy.unavailable}</strong></div>
                <div><span>{copy.subscriptionStatus}</span><strong>{copy.unavailable}</strong></div>
              </div>
              <p className="admin-data-note">{copy.billingUnavailable}</p>
            </article>
          </div>
        </>
      )}

      {activeTab === 'services' && (
        <section className="admin-panel admin-services-panel">
          <div className="admin-services-heading">
            <div><h2>{copy.serviceManagement}</h2><p>{copy.serviceDescription}</p></div>
            <div className="admin-service-actions">
              <button type="button" className="admin-secondary-button" onClick={openFamilyForm}>+ {copy.addFamily}</button>
              <button type="button" className="admin-primary-button" onClick={openProductForm}>+ {copy.addService}</button>
            </div>
          </div>

          {familyFormOpen && (
            <form className="admin-create-form admin-family-form" onSubmit={submitFamily}>
              <div className="admin-form-title"><strong>{copy.addFamily}</strong><button type="button" onClick={() => setFamilyFormOpen(false)} aria-label={copy.cancel}><FiX aria-hidden="true" /></button></div>
              <label>{copy.code}<input required maxLength={40} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={familyForm.code} onChange={(event) => setFamilyForm({ ...familyForm, code: event.target.value })} /></label>
              <label>{copy.frenchName}<input required maxLength={120} value={familyForm.name_fr} onChange={(event) => setFamilyForm({ ...familyForm, name_fr: event.target.value })} /></label>
              <label>{copy.englishName}<input required maxLength={120} value={familyForm.name_en} onChange={(event) => setFamilyForm({ ...familyForm, name_en: event.target.value })} /></label>
              <button className="admin-primary-button" type="submit" disabled={saving}>{copy.saveCategory}</button>
            </form>
          )}

          {productFormOpen && (
            <form className="admin-create-form admin-product-form" onSubmit={submitProduct}>
              <div className="admin-form-title"><strong>{copy.addService}</strong><button type="button" onClick={() => setProductFormOpen(false)} aria-label={copy.cancel}><FiX aria-hidden="true" /></button></div>
              {families.length ? (
                <>
                  <label>{copy.sku}<input required maxLength={40} value={productForm.sku} onChange={(event) => setProductForm({ ...productForm, sku: event.target.value })} /></label>
                  <label>{copy.category}<select required value={productForm.family_id} onChange={(event) => setProductForm({ ...productForm, family_id: event.target.value })}><option value="">{copy.chooseCategory}</option>{families.map((family) => <option key={family.id} value={family.id}>{english ? family.name_en : family.name_fr}</option>)}</select></label>
                  <label>{copy.frenchName}<input required maxLength={150} value={productForm.name_fr} onChange={(event) => setProductForm({ ...productForm, name_fr: event.target.value })} /></label>
                  <label>{copy.englishName}<input required maxLength={150} value={productForm.name_en} onChange={(event) => setProductForm({ ...productForm, name_en: event.target.value })} /></label>
                  <label>{copy.price}<input required type="number" min="0" step="1" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} /></label>
                  <label>{copy.renewalPrice}<input required type="number" min="0" step="1" value={productForm.renewal_price} onChange={(event) => setProductForm({ ...productForm, renewal_price: event.target.value })} /></label>
                  <label>{copy.billingTerm}<select value={productForm.billing_term} onChange={(event) => setProductForm({ ...productForm, billing_term: event.target.value })}><option value="annual">{english ? 'Annual' : 'Annuel'}</option><option value="monthly">{english ? 'Monthly' : 'Mensuel'}</option></select></label>
                  <button className="admin-primary-button" type="submit" disabled={saving}>{copy.saveService}</button>
                </>
              ) : (
                <p className="admin-empty-note">{copy.noFamilies} <button type="button" className="admin-text-button" onClick={openFamilyForm}>{copy.addFamily}</button></p>
              )}
            </form>
          )}

          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead><tr><th>{copy.service}</th><th>{copy.category}</th><th>{copy.price}</th><th>{copy.renewalPrice}</th><th>{copy.status}</th><th>{copy.actions}</th></tr></thead>
              <tbody>
                {products.map((product) => (
                  <Fragment key={product.id}>
                    <tr>
                      <td><strong>{english ? product.name_en : product.name_fr}</strong><small>{product.sku}</small></td>
                      <td>{english ? product.family_name_en : product.family_name_fr}</td>
                      <td>
                        {formatPrice(product.latest_version_price)}
                        {product.latest_version_billing_term && (
                          <small>
                            {copy.initialPrice} {copy[product.latest_version_billing_term]}
                          </small>
                        )}
                      </td>
                      <td>{formatPrice(product.latest_version_renewal_price)}</td>
                      <td><span className={`service-status${product.is_live ? ' is-published' : ''}`}><i />{product.is_live ? copy.active : product.latest_version_status === 'approved' ? copy.draft : copy.reviewPrice}</span></td>
                      <td className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-text-button"
                          onClick={() => startEditingProduct(product)}
                        >
                          {copy.modify}
                        </button>
                        {product.latest_version_status !== 'approved' ? (
                          <button type="button" className="admin-text-button" onClick={() => approveAndPublish(product)}>{copy.approveAndPublish}</button>
                        ) : (
                          <button type="button" className="admin-text-button" onClick={() => updateProduct(product, { is_published: !product.is_published }, copy.successUpdated)}>{product.is_published ? copy.unpublish : copy.publish}</button>
                        )}
                        <button type="button" className="admin-delete-button" onClick={() => deleteProduct(product)}>{copy.delete}</button>
                      </td>
                    </tr>
                    {editingProductId === product.id && (
                      <tr>
                        <td colSpan="6">
                          <form
                            className="admin-create-form admin-edit-product-form"
                            onSubmit={(event) => submitProductEdit(event, product)}
                          >
                            <div className="admin-form-title">
                              <strong>{copy.modify}: {english ? product.name_en : product.name_fr}</strong>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProductId(null);
                                  setEditProductForm(null);
                                }}
                                aria-label={copy.cancel}
                              >
                                <FiX aria-hidden="true" />
                              </button>
                            </div>
                            <label>{copy.sku}<input required maxLength={40} value={editProductForm.sku} onChange={(event) => setEditProductForm({ ...editProductForm, sku: event.target.value })} /></label>
                            <label>{copy.category}<select required value={editProductForm.family_id} onChange={(event) => setEditProductForm({ ...editProductForm, family_id: event.target.value })}>{families.map((family) => <option key={family.id} value={family.id}>{english ? family.name_en : family.name_fr}</option>)}</select></label>
                            <label>{copy.frenchName}<input required maxLength={150} value={editProductForm.name_fr} onChange={(event) => setEditProductForm({ ...editProductForm, name_fr: event.target.value })} /></label>
                            <label>{copy.englishName}<input required maxLength={150} value={editProductForm.name_en} onChange={(event) => setEditProductForm({ ...editProductForm, name_en: event.target.value })} /></label>
                            <label>{copy.price}<input required type="number" min="0" step="1" value={editProductForm.price} onChange={(event) => setEditProductForm({ ...editProductForm, price: event.target.value })} /></label>
                            <label>{copy.renewalPrice}<input required type="number" min="0" step="1" value={editProductForm.renewal_price} onChange={(event) => setEditProductForm({ ...editProductForm, renewal_price: event.target.value })} /></label>
                            <label>{copy.billingTerm}<select value={editProductForm.billing_term} onChange={(event) => setEditProductForm({ ...editProductForm, billing_term: event.target.value })}><option value="annual">{english ? 'Annual' : 'Annuel'}</option><option value="monthly">{english ? 'Monthly' : 'Mensuel'}</option></select></label>
                            <button className="admin-primary-button" type="submit" disabled={saving}>{copy.saveChanges}</button>
                          </form>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {!products.length && <tr><td className="admin-empty-row" colSpan="6">{copy.noServices}</td></tr>}
              </tbody>
            </table>
          </div>
          <a className="admin-advanced-link" href="/admin/catalogue/product/" target="_blank" rel="noreferrer">{copy.manageInDjango} <span><FiArrowUpRight /></span></a>
          <a className="admin-advanced-link" href="/admin/catalogue/productversion/" target="_blank" rel="noreferrer">{english ? 'Review service pricing' : 'Valider les tarifs'} <span><FiArrowUpRight /></span></a>
        </section>
      )}

      {activeTab === 'customers' && (
        <section className="admin-panel admin-services-panel">
          <div className="admin-panel-heading">
            <div><h2>{copy.customers}</h2><p>{dashboard.users.total} {copy.totalUsers.toLowerCase()}</p></div>
          </div>
          <CustomerTable users={recentUsers} copy={copy} english={english} formattedDate={formattedDate} />
        </section>
      )}
    </section>
  );
}

function CustomerTable({ users, copy, english, formattedDate }) {
  return (
    <div className="admin-table-scroll">
      <table className="admin-table">
        <thead><tr><th>{copy.customer}</th><th>{copy.joined}</th></tr></thead>
        <tbody>
          {users.map((customer) => (
            <tr key={customer.id}>
              <td><span className="customer-name-cell"><span className="customer-avatar">{customer.name.charAt(0).toUpperCase()}</span><span><strong>{customer.name}</strong><small>{customer.email}</small></span></span></td>
              <td>{formattedDate(customer.date_joined)}</td>
            </tr>
          ))}
          {!users.length && <tr><td className="admin-empty-row" colSpan="2">{english ? 'No customers yet.' : 'Aucun client pour le moment.'}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default AdminDashboard;
