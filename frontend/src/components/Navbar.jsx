import { useState } from 'react';
import { FiArrowUpRight, FiMoon, FiSun } from 'react-icons/fi';
import './Navbar.css';

const navigation = [
  { fr: 'Accueil', en: 'Home', href: '#accueil' },
  { fr: 'Nos solutions', en: 'Solutions', href: '#solutions' },
  { fr: 'Pourquoi nous', en: 'Why us', href: '#avantages' },
  { fr: 'Contact', en: 'Contact', href: '#contact' },
];

const solutions = [
  { family: 'email', fr: 'E-mail professionnel', en: 'Professional email' },
  { family: 'domain', fr: 'Nom de domaine', en: 'Domain name' },
  { family: 'business-space', fr: 'Business Space', en: 'Business Space' },
  { family: 'hosting,vps', fr: 'Hébergement & VPS', en: 'Hosting & VPS' },
  { family: 'websites', fr: 'Création de site web', en: 'Website services' },
  { family: 'migration', fr: 'Migration & protection', en: 'Migration & protection' },
];

function Navbar({
  theme,
  onThemeToggle,
  user,
  authReady,
  language,
  currentPath,
  onLanguageChange,
  onLoginClick,
  onLogout,
  onHomeNavigate,
  onBrowseOffers,
  onDashboardClick,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [solutionsOpen, setSolutionsOpen] = useState(false);
  const english = language === 'en';
  const currentLocation = currentPath.split('#')[0];
  const currentHash = currentPath.split('#')[1];
  const currentRoute = currentLocation.replace(/^\/(?:fr|en)(?=\/|$)/, '') || '/';
  const isDashboardPage = /^\/dashboard\/?$/.test(currentRoute);
  const isHomePage = currentRoute === '/';
  const activeSection = isHomePage ? (currentHash ? `#${currentHash}` : '#accueil') : '';
  const username = user?.first_name || user?.email?.split('@')[0] || '';
  const userInitial = username.trim().charAt(0).toUpperCase();

  const closeMenu = () => {
    setMenuOpen(false);
    setSolutionsOpen(false);
  };
  const navigateHome = (hash) => {
    closeMenu();
    onHomeNavigate(hash);
  };

  return (
    <header className="site-header">
      <div className="navbar">
        <a
          className="brand"
          href={`/${language}/#accueil`}
          aria-label="ProfessionalMail, accueil"
          onClick={(event) => {
            event.preventDefault();
            navigateHome('#accueil');
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <img src={`${process.env.PUBLIC_URL}/favicon.svg`} alt="" />
          </span>
          <span className="brand-name">
            Professional<span>Mail</span>
          </span>
        </a>

        <button
          className={`mobile-menu-toggle${menuOpen ? ' is-open' : ''}`}
          type="button"
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          <span />
          <span />
        </button>

        <nav
          className={`nav-content${menuOpen ? ' is-open' : ''}`}
          aria-label={english ? 'Main navigation' : 'Navigation principale'}
        >
          <div className="nav-links">
            {navigation.map((item) => (
              item.href === '#solutions' ? (
                <div className="nav-solutions" key={item.href}>
                  <a
                    className={activeSection === item.href ? 'nav-link-active' : ''}
                    href={`/${language}/${item.href}`}
                    aria-current={activeSection === item.href ? 'page' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      navigateHome(item.href);
                    }}
                  >
                    {item[language]} <span aria-hidden="true">⌄</span>
                  </a>
                  <button
                    className="nav-solutions-mobile-toggle"
                    type="button"
                    aria-label={english ? 'Show solutions' : 'Afficher les solutions'}
                    aria-expanded={solutionsOpen}
                    onClick={() => setSolutionsOpen((isOpen) => !isOpen)}
                  >
                    <span aria-hidden="true">⌄</span>
                  </button>
                  <div className={`nav-solutions-dropdown${solutionsOpen ? ' is-open' : ''}`}>
                    {solutions.map((solution) => (
                      <a
                        href={`/${language}/offers/${encodeURIComponent(solution.family.replace(/,/g, '-'))}`}
                        key={solution.family}
                        onClick={(event) => {
                          event.preventDefault();
                          closeMenu();
                          onBrowseOffers(solution.family);
                        }}
                      >
                        {solution[language]}
                      </a>
                    ))}
                  </div>
                </div>
              ) : (
                <a
                  href={`/${language}/${item.href}`}
                  key={item.href}
                  className={activeSection === item.href ? 'nav-link-active' : ''}
                  aria-current={activeSection === item.href ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    setSolutionsOpen(false);
                    navigateHome(item.href);
                  }}
                >
                  {item[language]}
                </a>
              )
            ))}
            {user?.is_staff && (
              <a
                href={`/${language}/dashboard`}
                className={`nav-dashboard-link${isDashboardPage ? ' nav-link-active' : ''}`}
                aria-current={isDashboardPage ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  closeMenu();
                  onDashboardClick();
                }}
              >
                {english ? 'Dashboard' : 'Tableau de bord'}
              </a>
            )}
          </div>
          <div className="nav-actions">
            <button
              className="theme-toggle"
              type="button"
              onClick={onThemeToggle}
              aria-label={theme === 'dark'
                ? (english ? 'Switch to light mode' : 'Activer le mode clair')
                : (english ? 'Switch to dark mode' : 'Activer le mode sombre')}
              title={theme === 'dark'
                ? (english ? 'Light mode' : 'Mode clair')
                : (english ? 'Dark mode' : 'Mode sombre')}
              aria-pressed={theme === 'dark'}
            >
              {theme === 'dark' ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
            </button>
            <div className="language-toggle" aria-label={english ? 'Site language' : 'Langue du site'}>
              <button
                type="button"
                className={language === 'fr' ? 'language-active' : ''}
                aria-pressed={language === 'fr'}
                onClick={() => onLanguageChange('fr')}
              >
                FR
              </button>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                className={language === 'en' ? 'language-active' : ''}
                aria-pressed={language === 'en'}
                onClick={() => onLanguageChange('en')}
              >
                EN
              </button>
            </div>
            {authReady && user ? (
              <>
                <div className="nav-user-profile">
                  <span className="nav-user-avatar" aria-hidden="true">
                    {userInitial}
                    <span className="nav-online-dot" />
                  </span>
                  <span className="nav-greeting">
                    {english ? 'Hello' : 'Bonjour'}, {username}
                  </span>
                </div>
                <button className="nav-login-button" type="button" onClick={onLogout}>
                  {english ? 'Sign out' : 'Déconnexion'}
                </button>
              </>
            ) : (
              <button
                className="nav-login-button"
                type="button"
                onClick={() => {
                  closeMenu();
                  onLoginClick();
                }}
              >
                {english ? 'Sign in' : 'Connexion'} <span aria-hidden="true"><FiArrowUpRight /></span>
              </button>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
