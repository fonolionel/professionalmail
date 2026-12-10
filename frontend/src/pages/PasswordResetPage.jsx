import { useState } from 'react';
import './PasswordResetPage.css';

import { API_BASE_URL } from '../config';
import AuthBrand from '../components/AuthBrand';
import PasswordInput from '../components/PasswordInput';

function getErrorMessage(data, fallback) {
  if (typeof data.detail === 'string') return data.detail;
  const messages = Object.values(data)
    .flatMap((value) => (Array.isArray(value) ? value : []))
    .filter((value) => typeof value === 'string');
  return messages.join(' ') || fallback;
}

function PasswordResetPage({ language, onBack }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const english = language === 'en';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const params = new URLSearchParams(window.location.search);

    try {
      const response = await fetch(`${API_BASE_URL}/api/accounts/password-reset/confirm/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: params.get('uid'),
          token: params.get('token'),
          new_password: password,
          confirm_password: confirmation,
        }),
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
          getErrorMessage(
            data,
            english
              ? 'This reset link is invalid or expired.'
              : 'Ce lien de réinitialisation est invalide ou expiré.',
          ),
        );
      }
      setComplete(true);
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

  return (
    <section className="password-reset-page" aria-labelledby="password-reset-title">
      <div className="password-reset-card">
        <AuthBrand />
        <div className="login-eyebrow">
          {english ? 'YOUR PROFESSIONAL ACCOUNT' : 'VOTRE ESPACE PROFESSIONNEL'}
        </div>
        <h1 id="password-reset-title">
          {complete
            ? english
              ? 'Password updated.'
              : 'Mot de passe mis à jour.'
            : english
              ? 'Choose a new password.'
              : 'Choisissez un nouveau mot de passe.'}
        </h1>

        {complete ? (
          <>
            <p className="password-reset-description">
              {english
                ? 'You can now sign in with your new ProfessionalMail password. Google sign-in will continue to work.'
                : 'Vous pouvez vous connecter avec votre nouveau mot de passe ProfessionalMail. La connexion Google reste disponible.'}
            </p>
            <button className="login-submit" type="button" onClick={onBack}>
              {english ? 'Return to sign in' : 'Retourner à la connexion'}
            </button>
          </>
        ) : (
          <>
            <p className="password-reset-description">
              {english
                ? 'Use at least 8 characters. This changes your ProfessionalMail password, not your Google password.'
                : 'Utilisez au moins 8 caractères. Cela modifie votre mot de passe ProfessionalMail, pas votre mot de passe Google.'}
            </p>
            <form className="login-form" onSubmit={handleSubmit}>
              <label htmlFor="new-password">
                {english ? 'New password' : 'Nouveau mot de passe'}
              </label>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
                showLabel={english ? 'Show password' : 'Afficher le mot de passe'}
                hideLabel={english ? 'Hide password' : 'Masquer le mot de passe'}
              />
              <label htmlFor="confirm-new-password">
                {english ? 'Confirm new password' : 'Confirmez le nouveau mot de passe'}
              </label>
              <PasswordInput
                id="confirm-new-password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                minLength={8}
                required
                showLabel={english ? 'Show password' : 'Afficher le mot de passe'}
                hideLabel={english ? 'Hide password' : 'Masquer le mot de passe'}
              />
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
                  : english
                    ? 'Update password'
                    : 'Mettre à jour le mot de passe'}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}

export default PasswordResetPage;
