import { useEffect, useRef } from 'react';
import { FiX } from 'react-icons/fi';
import saspayLogo from '../assets/images/saspaylogo.png';
import './PaymentMethodDialog.css';

function PaymentMethodDialog({ language, onClose, onSelectSasPay, onSelectPayPal }) {
  const firstOptionRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const isFrench = language === 'fr';
  onCloseRef.current = onClose;

  useEffect(() => {
    firstOptionRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="payment-dialog-backdrop">
      <button
        className="payment-dialog-scrim"
        type="button"
        aria-label={isFrench ? 'Fermer le dialogue' : 'Close payment dialog'}
        onClick={onClose}
      />
      <section
        className="payment-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-dialog-title"
      >
        <button
          className="payment-dialog-close"
          type="button"
          aria-label={isFrench ? 'Fermer' : 'Close'}
          onClick={onClose}
        >
          <FiX aria-hidden="true" />
        </button>
        <h2 id="payment-dialog-title">
          {isFrench ? 'Choisissez un moyen de paiement' : 'Choose a payment method'}
        </h2>
        <p>
          {isFrench
            ? 'Sélectionnez votre mode de paiement préféré.'
            : 'Select your preferred way to pay.'}
        </p>
        <div className="payment-dialog-options">
          <button
            className="payment-dialog-option saspay"
            type="button"
            onClick={onSelectSasPay}
            ref={firstOptionRef}
          >
            <span className="payment-dialog-logo saspay-logo" aria-hidden="true">
              <img src={saspayLogo} alt="" />
            </span>
            <span>SasPay</span>
          </button>
          <button
            className="payment-dialog-option paypal"
            type="button"
            onClick={onSelectPayPal}
          >
            <span className="payment-dialog-logo paypal-logo" aria-hidden="true">P</span>
            <span>PayPal</span>
          </button>
        </div>
      </section>
    </div>
  );
}

export default PaymentMethodDialog;
