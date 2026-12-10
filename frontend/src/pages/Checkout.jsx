import { useEffect, useState } from 'react';
import { FiArrowLeft, FiStar } from 'react-icons/fi';
import './Checkout.css';

import { API_BASE_URL } from '../config';
const TOKEN_KEY = 'professionalmail.authToken';

const content = {
  fr: {
    eyebrow: 'VOTRE PROCHAIN PAS',
    title: 'Les offres disponibles',
    intro: 'Des offres publiées par ProfessionalMail, avec des tarifs validés.',
    loading: 'Chargement des offres…',
    emptyTitle: 'Aucune offre n’est disponible pour le moment.',
    emptyText: 'Les offres s’afficheront ici après la publication de tarifs approuvés dans le catalogue.',
    errorTitle: 'Le catalogue est indisponible.',
    errorText: 'Impossible de charger les offres. Réessayez dans quelques instants.',
    retry: 'Réessayer',
    back: 'Retour aux solutions',
    select: 'Choisir cette offre',
    selection: 'Votre sélection',
    setup: 'Frais de mise en service',
    renewal: 'Renouvellement',
    included: 'Inclus dans l’offre',
    taxIncluded: 'Taxes incluses',
    taxExcluded: 'Taxes non incluses',
    paymentTitle: 'Choisissez votre moyen de paiement',
    paymentIntro: 'PayPal affiche le total en USD après conversion du tarif XAF.',
    orange: 'Orange Money',
    mtn: 'MTN Mobile Money',
    paypal: 'PayPal',
    paypalStart: 'Continuer avec PayPal',
    paypalError: 'Le paiement PayPal n’a pas pu démarrer. Réessayez.',
    paypalConfirming: 'Confirmation du paiement PayPal…',
    paypalConfirmed: 'Paiement PayPal confirmé. Contactez notre équipe pour la mise en service.',
    comingSoon: 'Le paiement n’est pas encore ouvert.',
    paymentNotice: 'L’intégration de paiement doit d’abord être approuvée par AVG. Aucun montant ne sera débité et aucune donnée de paiement ne sera recueillie ici.',
    disabled: 'Paiement bientôt disponible',
    term: { monthly: 'par mois', annual: 'par an' },
    mailbox: (count) => `${count} boîte(s) e-mail`,
    storage: (amount) => `${amount} Mo de stockage`,
    features: 'Fonctionnalités',
    close: 'Fermer',
  },
  en: {
    eyebrow: 'YOUR NEXT STEP',
    title: 'Available offers',
    intro: 'Offers published by ProfessionalMail with approved pricing.',
    loading: 'Loading offers…',
    emptyTitle: 'No offers are available yet.',
    emptyText: 'Offers will appear here after approved prices are published in the catalogue.',
    errorTitle: 'The catalogue is unavailable.',
    errorText: 'We could not load offers. Please try again shortly.',
    retry: 'Try again',
    back: 'Back to solutions',
    select: 'Select this offer',
    selection: 'Your selection',
    setup: 'Setup fee',
    renewal: 'Renewal',
    included: 'Included with this offer',
    taxIncluded: 'Tax included',
    taxExcluded: 'Tax not included',
    paymentTitle: 'Choose a payment method',
    paymentIntro: 'PayPal shows the total in USD after converting the XAF price.',
    orange: 'Orange Money',
    mtn: 'MTN Mobile Money',
    paypal: 'PayPal',
    paypalStart: 'Continue with PayPal',
    paypalError: 'PayPal could not start the payment. Please try again.',
    paypalConfirming: 'Confirming PayPal payment…',
    paypalConfirmed: 'PayPal payment confirmed. Contact our team to arrange service setup.',
    comingSoon: 'Payments are not available yet.',
    paymentNotice: 'AVG must approve the payment integration first. No charge will be made and no payment details are collected here.',
    disabled: 'Payment coming soon',
    term: { monthly: 'per month', annual: 'per year' },
    mailbox: (count) => `${count} mailbox(es)`,
    storage: (amount) => `${amount} MB storage`,
    features: 'Features',
    close: 'Close',
  },
};

function formatPrice(value, language) {
  return `${new Intl.NumberFormat(language === 'en' ? 'en-US' : 'fr-FR', {
    maximumFractionDigits: 0,
  }).format(Number(value))} XAF`;
}

function ProductEntitlements({ entitlements, text }) {
  const details = [];
  if (Number.isFinite(entitlements?.mailboxes)) {
    details.push(text.mailbox(entitlements.mailboxes));
  }
  if (Number.isFinite(entitlements?.storage_mb)) {
    details.push(text.storage(entitlements.storage_mb));
  }
  if (Array.isArray(entitlements?.features) && entitlements.features.length) {
    details.push(`${text.features}: ${entitlements.features.join(', ')}`);
  }

  if (!details.length) {
    return null;
  }

  return (
    <div className="offer-entitlements">
      <span>{text.included}</span>
      <ul>
        {details.map((detail) => <li key={detail}>{detail}</li>)}
      </ul>
    </div>
  );
}

function Checkout({ language, family, selectedProductId, onBack }) {
  const text = content[language];
  const [offers, setOffers] = useState([]);
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [paypalBusy, setPaypalBusy] = useState(false);
  const [paypalNotice, setPaypalNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const token = window.sessionStorage.getItem(TOKEN_KEY);
    const query = new URLSearchParams();
    if (family) {
      query.set('family', family);
    }

    setLoading(true);
    setError(false);
    fetch(`${API_BASE_URL}/api/catalogue/products/?${query.toString()}`, {
      signal: controller.signal,
      headers: token ? { Authorization: `Token ${token}` } : {},
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Catalogue request failed (${response.status}).`);
        }
        return response.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error('Catalogue response is invalid.');
        }
        const availableOffers = data.filter((offer) => offer.current_version);
        setOffers(availableOffers);
        setSelectedOffer(
          availableOffers.find((offer) => String(offer.id) === selectedProductId) || null,
        );
        setPaymentMethod('');
      })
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
  }, [family, reloadKey, selectedProductId]);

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
    if (params.get('paypal') !== 'return' || !orderId) return undefined;
    let cancelled = false;
    const capture = async () => {
      setPaypalNotice(text.paypalConfirming);
      try {
        const token = window.sessionStorage.getItem(TOKEN_KEY);
        const response = await fetch(`${API_BASE_URL}/api/billing/paypal/capture/`, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Token ${token}` },
          body: JSON.stringify({ order_id: orderId }),
        });
        const data = await response.json();
        if (!response.ok || data.status !== 'completed') throw new Error(data.detail || text.paypalError);
        if (!cancelled) setPaypalNotice(text.paypalConfirmed);
      } catch (captureError) {
        if (!cancelled) setPaypalNotice(captureError.message || text.paypalError);
      }
      if (!cancelled) {
        params.delete('paypal');
        params.delete('token');
        params.delete('PayerID');
        const query = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
      }
    };
    capture();
    return () => { cancelled = true; };
  }, [language, text]);

  async function startPayPalCheckout() {
    if (!selectedOffer || paypalBusy) return;
    setPaypalBusy(true);
    setPaypalNotice('');
    try {
      const token = window.sessionStorage.getItem(TOKEN_KEY);
      const response = await fetch(`${API_BASE_URL}/api/billing/paypal/orders/`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Token ${token}` },
        body: JSON.stringify({ purchase_type: 'catalogue', product_id: selectedOffer.id }),
      });
      const data = await response.json();
      if (!response.ok || !data.approval_url) throw new Error(data.detail || text.paypalError);
      window.location.assign(data.approval_url);
    } catch (checkoutError) {
      setPaypalNotice(checkoutError.message || text.paypalError);
      setPaypalBusy(false);
    }
  }

  const getLocalizedValue = (offer, field) => (
    language === 'en'
      ? offer[`${field}_en`] || offer[`${field}_fr`]
      : offer[`${field}_fr`] || offer[`${field}_en`]
  );

  return (
    <section className="checkout-page">
      <div className="checkout-container">
        <button className="checkout-back" type="button" onClick={onBack}>
          <span aria-hidden="true"><FiArrowLeft /></span> {text.back}
        </button>
        <div className="checkout-eyebrow">{text.eyebrow}</div>
        <h1>{text.title}</h1>
        <p className="checkout-intro">{text.intro}</p>

        {loading && (
          <p className="checkout-state" role="status">{text.loading}</p>
        )}

        {!loading && error && (
          <div className="checkout-state checkout-state-error" role="alert">
            <h2>{text.errorTitle}</h2>
            <p>{text.errorText}</p>
            <button type="button" onClick={() => setReloadKey((key) => key + 1)}>
              {text.retry}
            </button>
          </div>
        )}

        {!loading && !error && offers.length === 0 && (
          <div className="checkout-state">
            <span className="checkout-empty-icon" aria-hidden="true"><FiStar /></span>
            <h2>{text.emptyTitle}</h2>
            <p>{text.emptyText}</p>
          </div>
        )}

        {!loading && !error && offers.length > 0 && (
          <div className="offers-grid">
            {offers.map((offer) => {
              const version = offer.current_version;
              const selected = selectedOffer?.id === offer.id;
              return (
                <article
                  className={`offer-card${selected ? ' is-selected' : ''}`}
                  key={offer.id}
                >
                  <div className="offer-family">
                    {language === 'en' ? offer.family.name_en : offer.family.name_fr}
                  </div>
                  <h2>{getLocalizedValue(offer, 'name')}</h2>
                  <p className="offer-description">
                    {getLocalizedValue(offer, 'description')}
                  </p>
                  <div className="offer-price">
                    <strong>{formatPrice(version.price, language)}</strong>
                    <span>{text.term[version.billing_term] || ''}</span>
                  </div>
                  <div className="offer-details">
                    <p>
                      <span>{text.setup}</span>
                      <strong>{formatPrice(version.setup_fee, language)}</strong>
                    </p>
                    <p>
                      <span>{text.renewal}</span>
                      <strong>
                        {formatPrice(version.renewal_price, language)}{' '}
                        {text.term[version.billing_term] || ''}
                      </strong>
                    </p>
                  </div>
                  <p className="offer-tax">
                    {version.tax_included ? text.taxIncluded : text.taxExcluded}
                  </p>
                  <ProductEntitlements entitlements={version.entitlements} text={text} />
                  <button
                    className="offer-select"
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedOffer(offer);
                      setPaymentMethod('');
                    }}
                  >
                    {selected ? text.selection : text.select}
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {selectedOffer && (
          <section className="payment-panel" aria-labelledby="payment-title">
            <div className="payment-panel-heading">
              <div>
                <div className="checkout-eyebrow">{text.selection}</div>
                <h2 id="payment-title">{text.paymentTitle}</h2>
                <p>{text.paymentIntro}</p>
              </div>
              <strong>
                {formatPrice(selectedOffer.current_version.price, language)}
              </strong>
            </div>
            <div className="payment-methods">
              {[
                { id: 'orange_money', label: text.orange, mark: 'OM' },
                { id: 'mtn_mobile_money', label: text.mtn, mark: 'MTN' },
                { id: 'paypal', label: text.paypal, mark: 'P' },
              ].map((method) => (
                <label
                  className={`payment-method${paymentMethod === method.id ? ' is-selected' : ''}`}
                  key={method.id}
                >
                  <input
                    type="radio"
                    name="payment-method"
                    value={method.id}
                    checked={paymentMethod === method.id}
                    onChange={() => setPaymentMethod(method.id)}
                  />
                  <span className={`payment-method-mark ${method.id}`}>{method.mark}</span>
                  <span>{method.label}</span>
                </label>
              ))}
            </div>
            {paypalNotice && <p className="paypal-checkout-status" role="status">{paypalNotice}</p>}
            {paymentMethod === 'paypal' ? (
              <button className="payment-disabled paypal-checkout-button" type="button" disabled={paypalBusy} onClick={startPayPalCheckout}>
                {paypalBusy ? text.loading : text.paypalStart}
              </button>
            ) : (
              <>
                <div className="payment-pending">
                  <strong>{text.comingSoon}</strong>
                  <p>{text.paymentNotice}</p>
                </div>
                <button className="payment-disabled" type="button" disabled title={text.paymentNotice}>{text.disabled}</button>
              </>
            )}
          </section>
        )}
      </div>
    </section>
  );
}

export default Checkout;
