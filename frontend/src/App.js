import { useCallback, useEffect, useState } from 'react';
import './App.css';
import LoginModal from './components/LoginModal';
import Navbar from './components/Navbar';
import Checkout from './pages/Checkout';
import AdminDashboard from './pages/AdminDashboard';
import Home from './pages/Home';
import OffersPage from './pages/OffersPage';
import PasswordResetPage from './pages/PasswordResetPage';
import CookieConsent from './components/CookieConsent';
import { API_BASE_URL } from './config';
const THEME_KEY = 'professionalmail.theme.v2';
const TOKEN_KEY = 'professionalmail.authToken';

function App() {
  const [theme, setTheme] = useState(() => {
    const savedTheme = window.localStorage.getItem(THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
    return 'light';
  });
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [language, setLanguage] = useState(() => (
    window.location.pathname.startsWith('/en') ? 'en' : 'fr'
  ));
  const [currentPath, setCurrentPath] = useState(
    `${window.location.pathname}${window.location.hash}`,
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const navigate = useCallback((path, replace = false) => {
    const localizedPath = `/${language}${path}`;
    if (replace) {
      window.history.replaceState({}, '', localizedPath);
    } else {
      window.history.pushState({}, '', localizedPath);
    }
    setCurrentPath(`${window.location.pathname}${window.location.hash}`);
  }, [language]);

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(`${window.location.pathname}${window.location.hash}`);
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const token = window.sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
      setAuthReady(true);
      return () => {
        active = false;
      };
    }

    fetch(`${API_BASE_URL}/api/accounts/me/`, {
      headers: { Authorization: `Token ${token}` },
    })
      .then((response) => {
        if (!response.ok) {
          if (response.status === 401) {
            window.sessionStorage.removeItem(TOKEN_KEY);
          }
          throw new Error(`Session check failed (${response.status}).`);
        }
        return response.json();
      })
      .then((profile) => {
        if (active) {
          setUser(profile);
        }
      })
      .catch((error) => {
        console.warn('Could not validate the saved session.', error);
      })
      .finally(() => {
        if (active) {
          setAuthReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogin = (token, profile) => {
    window.sessionStorage.setItem(TOKEN_KEY, token);
    setUser(profile);
    setLoginOpen(false);
    const pendingFamily = window.sessionStorage.getItem('professionalmail.pendingFamily');
    if (pendingFamily) {
      const pendingOffer = window.sessionStorage.getItem('professionalmail.pendingOffer');
      window.sessionStorage.removeItem('professionalmail.pendingFamily');
      window.sessionStorage.removeItem('professionalmail.pendingOffer');
      const query = new URLSearchParams({ family: pendingFamily });
      if (pendingOffer) {
        query.set('product', pendingOffer);
      }
      navigate(`/checkout/?${query.toString()}`);
    }
  };

  const handleLogout = async () => {
    const token = window.sessionStorage.getItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
    if (currentPath.startsWith('/checkout')) {
      navigate('/');
    }

    if (token) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/accounts/logout/`, {
          method: 'POST',
          headers: { Authorization: `Token ${token}` },
        });
        if (!response.ok) {
          console.warn('The server could not invalidate the signed-out session.');
        }
      } catch (error) {
        console.warn('The server could not be reached during logout.', error);
      }
    }
  };

  const handleBrowseOffers = (family = '') => {
    const categorySlug = family.replace(/,/g, '-');
    navigate(`/offers/${encodeURIComponent(categorySlug)}`);
  };

  const handleChooseOffer = (offer, family) => {
    if (!user) {
      window.sessionStorage.setItem('professionalmail.pendingFamily', family);
      window.sessionStorage.setItem('professionalmail.pendingOffer', String(offer.id));
      setLoginOpen(true);
      return;
    }
    const query = new URLSearchParams({
      family,
      product: String(offer.id),
    });
    navigate(`/checkout/?${query.toString()}`);
  };

  const [currentLocation, currentHash = ''] = currentPath.split('#');
  const routePath = currentLocation.replace(/^\/(?:fr|en)(?=\/|$)/, '') || '/';
  const isPasswordResetRoute = /^\/reset-password\/?$/.test(routePath);
  const isCheckoutRoute = /^\/checkout\/?$/.test(routePath);
  const isAdminDashboardRoute = /^\/dashboard\/?$/.test(routePath);
  const offersMatch = routePath.match(/^\/offers\/([a-z0-9-]+)\/?$/);

  useEffect(() => {
    if (routePath !== '/' || !currentHash) {
      return undefined;
    }

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(currentHash)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentHash, routePath]);

  useEffect(() => {
    if (authReady && isCheckoutRoute && !user) {
      navigate('/');
      setLoginOpen(true);
    }
  }, [authReady, isCheckoutRoute, navigate, user]);

  useEffect(() => {
    if (authReady && isAdminDashboardRoute && (!user || !user.is_staff)) {
      navigate('/');
      if (!user) {
        setLoginOpen(true);
      }
    }
  }, [authReady, isAdminDashboardRoute, navigate, user]);

  return (
    <div className="app-shell">
      <Navbar
        theme={theme}
        onThemeToggle={() => setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'))}
        user={user}
        authReady={authReady}
        language={language}
        currentPath={currentPath}
        onLanguageChange={setLanguage}
        onLoginClick={() => setLoginOpen(true)}
        onLogout={handleLogout}
        onHomeNavigate={(hash) => navigate(`/${hash}`)}
        onBrowseOffers={handleBrowseOffers}
        onDashboardClick={() => navigate('/dashboard')}
      />
      <main id="main-content">
        {isPasswordResetRoute ? (
          <PasswordResetPage
            language={language}
            onBack={() => {
              navigate('/');
              setLoginOpen(true);
            }}
          />
        ) : isAdminDashboardRoute && user?.is_staff ? (
          <AdminDashboard user={user} language={language} />
        ) : offersMatch ? (
          <OffersPage
            language={language}
            categorySlug={offersMatch[1]}
            isAuthenticated={Boolean(user)}
            onRequestLogin={() => setLoginOpen(true)}
            onBack={() => navigate('/#solutions')}
            onChooseOffer={handleChooseOffer}
          />
        ) : isCheckoutRoute && user ? (
          <Checkout
            language={language}
            family={new URLSearchParams(window.location.search).get('family') || ''}
            selectedProductId={new URLSearchParams(window.location.search).get('product') || ''}
            onBack={() => navigate('/#solutions')}
          />
        ) : (
          <Home language={language} onBrowseOffers={handleBrowseOffers} />
        )}
      </main>
      {loginOpen && (
        <LoginModal
          onClose={() => setLoginOpen(false)}
          onLogin={handleLogin}
          language={language}
        />
      )}
      <CookieConsent language={language} />
    </div>
  );
}

export default App;
