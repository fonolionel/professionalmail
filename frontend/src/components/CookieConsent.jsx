import { useState } from 'react';
import './CookieConsent.css';

const CONSENT_KEY = 'professionalmail.cookieConsent';

function CookieConsent({ language }) {
  const english = language === 'en';
  const [choice, setChoice] = useState(() => window.localStorage.getItem(CONSENT_KEY));

  const saveChoice = (value) => {
    window.localStorage.setItem(CONSENT_KEY, value);
    setChoice(value);
  };

  if (choice) return null;

  return (
    <aside className="cookie-consent" aria-label={english ? 'Cookie preferences' : 'Préférences des cookies'}>
      <div className="cookie-consent-message">
        <span className="cookie-consent-icon" aria-hidden="true">🍪</span>
        <p>
          {english
            ? 'Would you like to accept cookies? They help us improve your experience.'
            : 'Acceptez-vous les cookies ? Ils nous aident à améliorer votre expérience.'}
        </p>
      </div>
      <div className="cookie-consent-actions">
        <button className="cookie-reject" type="button" onClick={() => saveChoice('rejected')}>
          {english ? 'Reject' : 'Refuser'}
        </button>
        <button className="cookie-accept" type="button" onClick={() => saveChoice('accepted')}>
          {english ? 'Accept' : 'Accepter'}
        </button>
      </div>
    </aside>
  );
}

export default CookieConsent;
