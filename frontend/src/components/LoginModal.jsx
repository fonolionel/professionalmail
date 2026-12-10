import { useEffect, useRef, useState } from 'react';
import { FiArrowUpRight, FiX } from 'react-icons/fi';
import './LoginModal.css';

import { API_BASE_URL, GOOGLE_CLIENT_ID } from '../config';
import AuthBrand from './AuthBrand';
import PasswordInput from './PasswordInput';

let googleCredentialHandler = null;
let googleIdentityInitialized = false;

function getApiError(data, fallback) {
  if (typeof data.detail === 'string') {
    return data.detail;
  }
  if (Array.isArray(data.non_field_errors)) {
    return data.non_field_errors.join(' ');
  }

  const fieldErrors = Object.entries(data)
    .filter(([, errors]) => Array.isArray(errors))
    .map(([, errors]) => errors.join(' '));
  return fieldErrors.length ? fieldErrors.join(' ') : fallback;
}

function LoginModal({ onClose, onLogin, language }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [debugResetUrl, setDebugResetUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef(null);
  const googleButtonRef = useRef(null);
  const googleLoginHandler = useRef(null);
  const english = language === 'en';

  googleLoginHandler.current = async (credential) => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/accounts/google/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const responseBody = await response.text();
      let data;
      try {
        data = responseBody ? JSON.parse(responseBody) : {};
      } catch {
        throw new Error(
          english
            ? 'The account server is unavailable. Please try again later.'
            : 'Le serveur de comptes est indisponible. Veuillez réessayer plus tard.',
        );
      }
      if (!response.ok) {
        throw new Error(
          getApiError(
            data,
            english
              ? 'Google sign-in could not be completed. Please try again.'
              : 'La connexion Google a échoué. Veuillez réessayer.',
          ),
        );
      }
      if (!data.token || !data.user) {
        throw new Error(
          english
            ? 'The server did not create a sign-in session. Please try again.'
            : 'Le serveur n’a pas ouvert votre session. Veuillez réessayer.',
        );
      }
      onLogin(data.token, data.user);
    } catch (requestError) {
      setError(
        requestError.message === 'Failed to fetch'
          ? english
            ? 'Cannot reach the account server. Please try again later.'
            : 'Impossible de joindre le serveur de comptes. Veuillez réessayer plus tard.'
          : requestError.message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  useEffect(() => {
    dialogRef.current?.scrollTo(0, 0);
  }, [mode]);

  useEffect(() => {
    const buttonContainer = googleButtonRef.current;
    if (!GOOGLE_CLIENT_ID || !buttonContainer) return undefined;

    const renderGoogleButton = () => {
      if (!window.google?.accounts?.id || !buttonContainer.isConnected) return;
      buttonContainer.replaceChildren();
      googleCredentialHandler = googleLoginHandler;
      if (!googleIdentityInitialized) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (response.credential) {
              googleCredentialHandler?.current?.(response.credential);
            }
          },
        });
        googleIdentityInitialized = true;
      }
      window.google.accounts.id.renderButton(buttonContainer, {
        theme: 'outline',
        size: 'large',
        type: 'standard',
        text: mode === 'register' ? 'signup_with' : 'signin_with',
        shape: 'rectangular',
        locale: english ? 'en' : 'fr',
        width: buttonContainer.clientWidth || 400,
      });
      const buttonFrame = buttonContainer.querySelector('iframe');
      if (buttonFrame) {
        const frameWidth = buttonFrame.getBoundingClientRect().width;
        if (frameWidth > 0) {
          buttonFrame.style.transform = `scaleX(${buttonContainer.clientWidth / frameWidth})`;
          buttonFrame.style.transformOrigin = 'center';
        }
      }
    };
    const handleScriptError = () => {
      setError(
        english
          ? 'Google sign-in could not be loaded. Please use your email and password.'
          : 'La connexion Google ne peut pas être chargée. Utilisez votre e-mail et mot de passe.',
      );
    };

    let script = document.getElementById('google-identity-services');
    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else {
      if (!script) {
        script = document.createElement('script');
        script.id = 'google-identity-services';
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderGoogleButton, { once: true });
      script.addEventListener('error', handleScriptError, { once: true });
    }

    return () => {
      buttonContainer.replaceChildren();
      if (googleCredentialHandler === googleLoginHandler) {
        googleCredentialHandler = null;
      }
      script?.removeEventListener('load', renderGoogleButton);
      script?.removeEventListener('error', handleScriptError);
    };
  }, [english, mode]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setDebugResetUrl('');
    setSubmitting(true);

    const isRegistration = mode === 'register';
    const isForgotPassword = mode === 'forgot';
    const payload = isForgotPassword
      ? { email }
      : isRegistration
      ? {
          email,
          password,
          first_name: firstName,
          last_name: lastName,
          organization_name: organizationName,
          locale: language,
        }
      : { email, password };

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/accounts/${isForgotPassword ? 'password-reset' : isRegistration ? 'register' : 'login'}/`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const responseBody = await response.text();
      let data;
      try {
        data = responseBody ? JSON.parse(responseBody) : {};
      } catch {
        throw new Error(
          english
            ? 'The account server is unavailable. Make sure the Django backend is running.'
            : 'Le serveur de comptes est indisponible. Vérifiez que le backend Django fonctionne.',
        );
      }

      if (response.status === 429 && isForgotPassword) {
        const waitMatch = typeof data.detail === 'string'
          ? data.detail.match(/(\d+)\s+seconds?/i)
          : null;
        const waitMinutes = waitMatch
          ? Math.max(1, Math.ceil(Number(waitMatch[1]) / 60))
          : null;
        const waitText = waitMinutes
          ? english
            ? `${waitMinutes} minutes`
            : `${waitMinutes} minutes`
          : null;
        throw new Error(
          english
            ? `Too many reset requests. ${waitText ? `Try again in about ${waitText}.` : 'Please wait before trying again.'}`
            : `Trop de demandes de réinitialisation. ${waitText ? `Réessayez dans environ ${waitText}.` : 'Veuillez patienter avant de réessayer.'}`,
        );
      }

      if (!response.ok) {
        throw new Error(
          getApiError(
            data,
            english
              ? 'We could not complete your request. Please try again.'
              : 'La demande a échoué. Veuillez réessayer.',
          ),
        );
      }

      if (isForgotPassword) {
        setDebugResetUrl(data.debug_reset_url || '');
        setNotice(
          english
            ? 'If an account uses that email, a reset link has been sent. Check your inbox.'
            : 'Si un compte utilise cette adresse, un lien de réinitialisation a été envoyé. Vérifiez votre boîte mail.',
        );
        return;
      }

      if (!data.token || !data.user) {
        throw new Error(
          english
            ? 'The server did not create a sign-in session. Please try again.'
            : 'Le serveur n’a pas ouvert votre session. Veuillez réessayer.',
        );
      }

      onLogin(data.token, data.user);
    } catch (requestError) {
      setError(
        requestError.message === 'Failed to fetch'
          ? english
            ? 'Cannot reach the server. Check that the Django backend is running.'
            : 'Impossible de joindre le serveur. Vérifiez que le backend Django fonctionne.'
          : requestError.message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'forgot'
      ? english
        ? 'Reset your password.'
        : 'Réinitialisez votre mot de passe.'
      : mode === 'register'
      ? english
        ? 'Create your account.'
        : 'Créez votre compte.'
      : english
        ? 'Welcome back.'
        : 'Ravi de vous revoir.';

  return (
    <div
      className={`login-backdrop login-backdrop-${mode}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <section
        className={`login-dialog login-dialog-${mode}`}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
      >
        <AuthBrand />
        <button
          className="login-close"
          type="button"
          aria-label={english ? 'Close account dialog' : 'Fermer la fenêtre du compte'}
          onClick={onClose}
          disabled={submitting}
        >
          <FiX aria-hidden="true" />
        </button>
        <div className="login-eyebrow">
          {english ? 'YOUR PROFESSIONAL ACCOUNT' : 'VOTRE ESPACE PROFESSIONNEL'}
        </div>
        <h2 id="login-title">{title}</h2>

        <p className="login-description">
          {mode === 'forgot'
            ? english
              ? 'Enter your account email and we will send you a password reset link. Google sign-in will continue to work.'
              : 'Saisissez l’adresse e-mail de votre compte pour recevoir un lien. La connexion Google restera disponible.'
            : mode === 'register'
            ? english
              ? 'Create your customer account to explore offers and manage your services.'
              : 'Créez votre compte client pour découvrir les offres et gérer vos services.'
            : english
              ? 'Sign in to access your offers and customer account.'
              : 'Connectez-vous pour accéder à vos offres et à votre espace client.'}
        </p>

        {GOOGLE_CLIENT_ID && mode !== 'forgot' && (
          <div className="google-auth-section">
            <div className="login-divider" aria-hidden="true">
              <span>{english ? 'OR' : 'OU'}</span>
            </div>
            <div
              className="google-auth-button"
              ref={googleButtonRef}
              aria-label={english ? 'Continue with Google' : 'Continuer avec Google'}
            />
          </div>
        )}

        <form className="login-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="registration-name-fields">
              <div>
                <label htmlFor="register-first-name">
                  {english ? 'First name' : 'Prénom'}
                </label>
                <input
                  id="register-first-name"
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  maxLength={100}
                  required
                />
              </div>
              <div>
                <label htmlFor="register-last-name">
                  {english ? 'Last name' : 'Nom'}
                </label>
                <input
                  id="register-last-name"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  maxLength={100}
                  required
                />
              </div>
            </div>
          )}

          <label htmlFor="login-email">
            {english ? 'Email address' : 'Adresse e-mail'}
          </label>
          <input
            id="login-email"
            autoComplete="email"
            autoFocus
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={english ? 'you@company.com' : 'vous@entreprise.com'}
            required
          />

          {mode === 'register' && (
            <>
              <label htmlFor="register-organization">
                {english ? 'Company or organization' : 'Entreprise ou organisation'}
              </label>
              <input
                id="register-organization"
                autoComplete="organization"
                value={organizationName}
                onChange={(event) => setOrganizationName(event.target.value)}
                maxLength={200}
                required
              />
            </>
          )}

          {mode !== 'forgot' && (
            <>
              <label htmlFor="login-password">
                {english ? 'Password' : 'Mot de passe'}
              </label>
              <PasswordInput
                id="login-password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                placeholder={english ? 'Your password' : 'Votre mot de passe'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={mode === 'register' ? 8 : undefined}
                required
                showLabel={english ? 'Show password' : 'Afficher le mot de passe'}
                hideLabel={english ? 'Hide password' : 'Masquer le mot de passe'}
              />
            </>
          )}

          {notice && (
            <p className="login-notice" role="status">
              {notice}
              {debugResetUrl && (
                <>
                  <br />
                  <a href={debugResetUrl}>
                    {english ? 'Open local reset link' : 'Ouvrir le lien local'}
                  </a>
                </>
              )}
            </p>
          )}

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button className="login-submit" type="submit" disabled={submitting}>
            {submitting
              ? english
                ? 'Please wait…'
                : 'Veuillez patienter…'
              : mode === 'forgot'
                ? english
                  ? 'Send reset link'
                  : 'Envoyer le lien'
                : mode === 'register'
                ? english
                  ? 'Create account'
                  : 'Créer mon compte'
                : english
                  ? 'Sign in'
                  : 'Se connecter'}
            {!submitting && <span aria-hidden="true"><FiArrowUpRight /></span>}
          </button>
        </form>

        <div className={`login-account-note login-account-note-${mode}`}>
          {mode === 'login' && (
            <>
              <div className="login-account-main">
                <span>{english ? 'New here?' : 'Nouveau chez nous ?'}</span>
                <button
                  className="auth-switch-button"
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setMode('register');
                  }}
                >
                  {english ? 'Create an account' : 'Créer un compte'}
                </button>
              </div>
              <button
                className="auth-switch-button login-forgot-button"
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('forgot');
                }}
              >
                {english ? 'Forgot password?' : 'Mot de passe oublié ?'}
              </button>
            </>
          )}
          {mode === 'register' && (
            <div className="login-account-main">
              <span>
                {english
                  ? 'You will be signed in as soon as your account is created.'
                  : 'Vous serez connecté dès la création de votre compte.'}
              </span>
              <button
                className="auth-switch-button"
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('login');
                }}
              >
                {english ? 'Already registered? Sign in' : 'Déjà inscrit ? Se connecter'}
              </button>
            </div>
          )}
          {mode === 'forgot' && (
            <div className="login-account-main">
              <span>
                {english
                  ? 'Remembered your password?'
                  : 'Vous vous souvenez de votre mot de passe ?'}
              </span>
              <button
                className="auth-switch-button"
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('login');
                }}
              >
                {english ? 'Back to sign in' : 'Retour à la connexion'}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default LoginModal;
