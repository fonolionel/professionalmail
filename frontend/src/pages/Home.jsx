import { useEffect, useState } from 'react';
import {
  FiArrowUpRight,
  FiCheck,
  FiCheckCircle,
  FiGlobe,
  FiGrid,
  FiLayout,
  FiMail,
  FiMessageCircle,
  FiMapPin,
  FiPhone,
  FiServer,
  FiShield,
} from 'react-icons/fi';
import './Home.css';
import heroMailAnimation from '../assets/images/n3pu8MToXG.svg';
import WhyChoose from '../components/WhyChoose';

const WHATSAPP_PHONE = '18329976205';

const solutions = {
  fr: [
    {
      number: '01',
      family: 'email',
      icon: FiMail,
      title: 'E-mail professionnel',
      description: 'Une adresse à votre nom, pensée pour inspirer confiance à chaque échange.',
      detail: 'Voir les offres disponibles',
    },
    {
      number: '02',
      family: 'domain',
      icon: FiGlobe,
      title: 'Nom de domaine',
      description: 'Réservez votre identité en ligne en .cm, .com et bien plus encore.',
      detail: 'Voir les offres disponibles',
    },
    {
      number: '03',
      family: 'business-space',
      icon: FiGrid,
      title: 'Business Space',
      description: 'Rassemblez vos équipes et vos boîtes mail dans un espace unique.',
      detail: 'Voir les offres disponibles',
    },
    {
      number: '04',
      family: 'hosting,vps',
      icon: FiServer,
      title: 'Hébergement & VPS',
      description: 'Des bases fiables et évolutives pour vos outils et vos projets web.',
      detail: 'Voir les offres disponibles',
    },
    {
      number: '05',
      family: 'websites',
      icon: FiLayout,
      title: 'Création de site web',
      description: 'Une présence sur le web professionnelle, de la conception à la mise en ligne.',
      detail: 'Voir les offres disponibles',
    },
    {
      number: '06',
      family: 'migration',
      icon: FiShield,
      title: 'Migration & protection',
      description: 'Transférez vos services en toute sérénité et protégez ce qui compte.',
      detail: 'Voir les offres disponibles',
    },
  ],
  en: [
    {
      number: '01',
      icon: FiMail,
      family: 'email',
      title: 'Professional email',
      description: 'An email address in your name, built to make every conversation count.',
      detail: 'Explore available offers',
    },
    {
      number: '02',
      icon: FiGlobe,
      family: 'domain',
      title: 'Domain name',
      description: 'Claim your online identity with .cm, .com and more.',
      detail: 'Explore available offers',
    },
    {
      number: '03',
      icon: FiGrid,
      family: 'business-space',
      title: 'Business Space',
      description: 'Bring your teams and mailboxes together in one place.',
      detail: 'Explore available offers',
    },
    {
      number: '04',
      icon: FiServer,
      family: 'hosting,vps',
      title: 'Hosting & VPS',
      description: 'Reliable, scalable foundations for your tools and web projects.',
      detail: 'Explore available offers',
    },
    {
      number: '05',
      icon: FiLayout,
      family: 'websites',
      title: 'Website services',
      description: 'A professional online presence, from design to launch.',
      detail: 'Explore available offers',
    },
    {
      number: '06',
      icon: FiShield,
      family: 'migration',
      title: 'Migration & protection',
      description: 'Move your services with confidence and protect what matters.',
      detail: 'Explore available offers',
    },
  ],
};

const copy = {
  fr: {
    eyebrow: 'LA TECHNOLOGIE, À VOTRE PORTÉE',
    domainTagTitle: 'Votre domaine',
    domainTagName: 'votreentreprise.cm',
    securityTagTitle: 'Vos données protégées',
    securityTagDescription: 'Sécurité intégrée',
    headline: <>Votre entreprise avance.<br /><span>Votre présence numérique aussi.</span></>,
    description: 'Une adresse email à votre nom. Un domaine qui vous ressemble. Les services dont votre équipe a besoin, réunis dans un espace où vous pouvez choisir votre offre, payer et suivre sa mise en service.',
    heroSlides: [
      {
        title: 'Trouvez le nom de votre prochaine étape.',
        description: 'Recherchez votre domaine ou utilisez celui que vous possédez déjà. Nous vous guidons ensuite vers une offre adaptée à votre activité.',
      },
      {
        title: 'Commencez par votre identité professionnelle.',
        description: 'Une adresse sur votre domaine permet à vos interlocuteurs de vous reconnaître. Ajoutez des boîtes pour votre équipe, choisissez un hébergement pour votre site ou préparez une application sur VPS. Chaque offre précise ses ressources et ses conditions.',
      },
      {
        title: 'Votre commande reste visible.',
        description: 'Consultez le paiement, les étapes de configuration, les services actifs et les prochaines échéances depuis votre compte. Si votre projet demande un accompagnement, retrouvez les échanges et les actions attendues au même endroit.',
      },
      {
        title: 'Vous avez déjà un site ou une messagerie ?',
        description: 'Préparez leur migration avec notre équipe. Nous commençons par comprendre votre configuration et convenons des étapes avant toute modification.',
      },
    ],
    findDomain: 'Trouver mon domaine',
    chooseEmail: 'Choisir mon offre email',
    existingDomain: 'J’ai déjà un domaine',
    partner: <>Un partenaire de confiance<br /><strong>pour les entreprises d’ici.</strong></>,
    scroll: 'DÉFILER POUR DÉCOUVRIR',
    trustTitle: 'VOTRE ENTREPRISE, CONNECTÉE AVEC CONFIANCE',
    trust: ['Accompagnement local', 'Des solutions évolutives', 'Un seul partenaire'],
    sectionEyebrow: 'UN ÉCOSYSTÈME, UNE SEULE ÉQUIPE',
    sectionTitle: <>Tout pour avancer.<br /><span>Rien de superflu.</span></>,
    sectionDescription: 'Que vous lanciez votre activité ou que vous changiez d’échelle, retrouvez les bons outils au même endroit.',
    contactEyebrow: 'ON EST LÀ POUR VOUS',
    contactTitle: 'Parlons de votre prochain projet.',
    contactDescription: 'Notre équipe à Douala est prête à vous accompagner.',
    contactLink: 'Contacter notre équipe',
    contactOverviewTitle: 'Une présence numérique organisée autour de votre activité.',
    contactOverviewParagraphs: [
      'ProfessionalMail accompagne les professionnels et les organisations qui souhaitent mieux gérer leur email, leurs domaines et leurs services web. Notre approche part de vos besoins et rend les offres, les étapes de mise en service et les échéances plus faciles à suivre.',
      'Le service s’inscrit dans le portefeuille Africa Venture Group. Nous coordonnons les prestations et les partenaires techniques retenus pour chaque offre. Les conditions du service précisent le fournisseur contractuel, les responsabilités et les modalités d’assistance.',
      'Vous préparez un achat, une migration ou une amélioration ? Présentez votre besoin dans le formulaire de contact. Si vous possédez déjà un service, ouvrez un ticket depuis votre compte pour rattacher votre demande au bon dossier.',
      'Votre confiance se construit avec des informations vérifiables. Consultez les conditions de vente, la politique de confidentialité et les règles de renouvellement avant de commander.',
    ],
    contactFormTitle: 'Parlez-nous de votre besoin',
    contactFirstName: 'Prénom',
    contactLastName: 'Nom',
    contactPhone: 'Numéro de téléphone',
    contactCompany: 'Nom de l’entreprise (facultatif)',
    contactEmail: 'Adresse e-mail',
    contactMessage: 'Votre besoin ou message',
    contactSend: 'Envoyer via WhatsApp',
    contactConfirmation: 'Votre message est prêt dans WhatsApp.',
    footerTagline: 'Votre partenaire pour une communication professionnelle et fiable.',
    footerQuickLinks: 'Liens rapides',
    footerHome: 'Accueil',
    footerAbout: 'Nos solutions',
    footerWhyUs: 'Pourquoi nous',
    footerContact: 'Contact',
    footerPartners: 'Partenaires',
    footerPartnerLocation: 'Guinée équatoriale (NF Group), situé à B/Buena Esperanza 1 - Cruce Centro Médico',
    footerCoordinates: 'Nos coordonnées',
    footerAddress: '573 Rue Sylvani, Douala, Cameroun',
    footerPhone: '+237 650 361 888',
    footerEmail: 'wecare@professionalmail.cm',
    footerWhatsapp: 'WhatsApp : +1 832 997 6205',
    footerRegionalLocations: 'Douala, Cameroun • Abidjan, Côte d’Ivoire • Lomé, Togo',
    footerPartnerPhone: '+240 222 677 770',
    footerPartnerEmail: 'nfgroup@professionalmail.cm',
  },
  en: {
    eyebrow: 'TECHNOLOGY WITHIN YOUR REACH',
    domainTagTitle: 'Your domain',
    domainTagName: 'yourcompany.cm',
    securityTagTitle: 'Your data is protected',
    securityTagDescription: 'Built-in security',
    headline: <>Give your business a<br /><span>digital presence you can grow.</span></>,
    description: 'Start with an email address on your own domain. Add the services your team needs and manage purchases, activation and renewals from a clear customer account.',
    heroSlides: [
      {
        title: 'Find the name for your next step.',
        description: 'Search for a domain or use one you already own. Then choose the email, hosting or project service that fits your activity.',
      },
      {
        title: 'Build a recognisable professional identity.',
        description: 'A domain-based address helps people recognise your business. Add mailboxes as your team grows, host your website or prepare an application on a VPS. Each offer explains its resources and terms.',
      },
      {
        title: 'Follow your order from payment to setup.',
        description: 'See what is active, what needs attention and when services renew. For a project requiring assistance, keep the discussion and next steps in the same space.',
      },
      {
        title: 'Already have a website or email service?',
        description: 'Plan its move with our team. We review the existing setup and agree the migration steps before making changes.',
      },
    ],
    findDomain: 'Find my domain',
    chooseEmail: 'Choose my email plan',
    existingDomain: 'I already have a domain',
    partner: <>A trusted partner<br /><strong>for businesses right here.</strong></>,
    scroll: 'SCROLL TO EXPLORE',
    trustTitle: 'YOUR BUSINESS, CONNECTED WITH CONFIDENCE',
    trust: ['Local support', 'Solutions that scale', 'One trusted partner'],
    sectionEyebrow: 'ONE ECOSYSTEM, ONE TEAM',
    sectionTitle: <>Everything you need.<br /><span>Nothing you don’t.</span></>,
    sectionDescription: 'Whether you are launching your business or scaling up, find the right tools all in one place.',
    contactEyebrow: 'WE’RE HERE TO HELP',
    contactTitle: 'Let’s talk about your next project.',
    contactDescription: 'Our team in Douala is ready to help.',
    contactLink: 'Contact our team',
    contactOverviewTitle: 'A digital presence organised around your business.',
    contactOverviewParagraphs: [
      'ProfessionalMail supports professionals and organisations that want a clearer way to manage email, domains and web services. We start with your requirements and make offers, setup steps and renewal dates easier to follow.',
      'The service is part of the Africa Venture Group portfolio. We coordinate delivery and the technical partners selected for each offer. Service terms identify the contracting provider, responsibilities and support arrangements.',
      'Planning a purchase, migration or improvement? Describe the requirement in the contact form. If you already have a service, open a ticket from your account so the request is linked to the correct record.',
      'Trust depends on information you can check. Review the sales terms, privacy information and renewal rules before ordering.',
    ],
    contactFormTitle: 'Tell us what you need',
    contactFirstName: 'First name',
    contactLastName: 'Last name',
    contactPhone: 'Phone number',
    contactCompany: 'Company name (optional)',
    contactEmail: 'Email',
    contactMessage: 'Your needs or message',
    contactSend: 'Send via WhatsApp',
    contactConfirmation: 'Your message is ready in WhatsApp.',
    footerTagline: 'Your partner for reliable professional communication.',
    footerQuickLinks: 'Quick links',
    footerHome: 'Home',
    footerAbout: 'Solutions',
    footerWhyUs: 'Why us',
    footerContact: 'Contact',
    footerPartners: 'Partners',
    footerPartnerLocation: 'Equatorial Guinea (NF Group), located at B/Buena Esperanza 1 - Cruce Centro Médico',
    footerCoordinates: 'Our contact details',
    footerAddress: '573 Rue Sylvani, Douala, Cameroon',
    footerPhone: '+237 650 361 888',
    footerEmail: 'wecare@professionalmail.cm',
    footerWhatsapp: 'WhatsApp: +1 832 997 6205',
    footerRegionalLocations: 'Douala, Cameroon • Abidjan, Côte d’Ivoire • Lomé, Togo',
    footerPartnerPhone: '+240 222 677 770',
    footerPartnerEmail: 'nfgroup@professionalmail.cm',
  },
};

function Home({ language, onBrowseOffers }) {
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);
  const [heroSlideVisible, setHeroSlideVisible] = useState(true);
  const [contactSubmitStatus, setContactSubmitStatus] = useState('');
  const text = copy[language];
  const heroSlide = text.heroSlides[activeHeroSlide];

  useEffect(() => {
    let transitionTimeout;
    const intervalId = window.setInterval(() => {
      setHeroSlideVisible(false);
      transitionTimeout = window.setTimeout(() => {
        setActiveHeroSlide((currentSlide) => (
          (currentSlide + 1) % text.heroSlides.length
        ));
        setHeroSlideVisible(true);
      }, 350);
    }, 9000);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(transitionTimeout);
    };
  }, [text.heroSlides.length]);

  useEffect(() => {
    const revealTargets = document.querySelectorAll(
      '.section-anchor, .trust-strip-inner, .section-heading, .solution-card, .why-copy, .why-carousel, .contact-panel',
    );
    if (!('IntersectionObserver' in window)) {
      revealTargets.forEach((element) => element.classList.add('scroll-reveal-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('scroll-reveal-visible');
          } else {
            entry.target.classList.remove('scroll-reveal-visible');
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' },
    );

    revealTargets.forEach((element, index) => {
      element.classList.add('scroll-reveal');
      if (element.classList.contains('solution-card')) {
        element.style.setProperty('--reveal-delay', `${(index % 6) * 70}ms`);
      }
      observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  const handleOfferClick = (family) => {
    onBrowseOffers(family);
  };

  const handleContactSubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const getValue = (name) => String(formData.get(name) || '').trim();
    const firstName = getValue('firstName');
    const lastName = getValue('lastName');
    const phone = getValue('phone');
    const company = getValue('company');
    const email = getValue('email');
    const message = getValue('message');
    const messageLines = language === 'en'
      ? [
        `First name: ${firstName}`,
        `Last name: ${lastName}`,
        `Phone number: ${phone}`,
        ...(company ? [`Company: ${company}`] : []),
        `Email: ${email}`,
        '',
        `Message: ${message}`,
      ]
      : [
        `Prénom : ${firstName}`,
        `Nom : ${lastName}`,
        `Téléphone : ${phone}`,
        ...(company ? [`Entreprise : ${company}`] : []),
        `E-mail : ${email}`,
        '',
        `Message : ${message}`,
      ];

    window.open(
      `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(messageLines.join('\n'))}`,
      '_blank',
      'noopener,noreferrer',
    );
    setContactSubmitStatus(text.contactConfirmation);
  };

  return (
    <>
      <section className="hero-section section-anchor" id="accueil">
        <div className="hero-container">
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span className="eyebrow-line" />
              {text.eyebrow}
            </div>
            <h1>{text.headline}</h1>
            <p className="hero-description">{text.description}</p>
            <div
              className={`hero-rotating-copy${heroSlideVisible ? '' : ' is-hidden'}`}
              aria-live="polite"
              aria-atomic="true"
            >
              <h2>{heroSlide.title}</h2>
              <p>{heroSlide.description}</p>
            </div>
            <div className="hero-actions">
              <button
                className="button-primary"
                type="button"
                onClick={() => handleOfferClick('domain')}
              >
                {text.findDomain} <span aria-hidden="true"><FiArrowUpRight /></span>
              </button>
              <button
                className="button-secondary"
                type="button"
                onClick={() => handleOfferClick('email')}
              >
                {text.chooseEmail}
              </button>
            </div>
            <button
              className="existing-domain-link"
              type="button"
              onClick={() => handleOfferClick('email')}
            >
              {text.existingDomain} <span aria-hidden="true"><FiArrowUpRight /></span>
            </button>
            <div className="hero-proof">
              <div className="proof-avatars" aria-hidden="true">
                <span>A</span>
                <span>M</span>
                <span>C</span>
              </div>
              <p>{text.partner}</p>
            </div>
          </div>

          <div className="hero-visual" aria-label="Illustration d'une messagerie professionnelle">
            <div className="visual-orbit orbit-outer" />
            <div className="visual-orbit orbit-inner" />
            <div className="visual-tag tag-domain">
              <span className="tag-icon" aria-hidden="true"><FiGlobe /></span>
              <span>
                <strong>{text.domainTagTitle}</strong>
                <small>{text.domainTagName}</small>
              </span>
            </div>
            <div className="hero-mail-graphic">
              <img className="hero-mail-illustration" src={heroMailAnimation} alt="" />
            </div>
            <div className="visual-tag tag-secure">
              <span className="secure-icon" aria-hidden="true"><FiCheckCircle /></span>
              <span>
                <strong>{text.securityTagTitle}</strong>
                <small>{text.securityTagDescription}</small>
              </span>
            </div>
          </div>
        </div>
        <a className="scroll-cue" href="#solutions">
          <span className="scroll-cue-line" />
          {text.scroll}
        </a>
      </section>

      <section className="trust-strip" aria-label={language === 'en' ? 'Our commitments' : 'Nos engagements'}>
        <div className="trust-strip-inner">
          <p>{text.trustTitle}</p>
          <div className="trust-items">
            {text.trust.map((item) => (
              <span key={item}><i aria-hidden="true"><FiCheck /></i> {item}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="solutions-section section-anchor" id="solutions">
        <div className="section-container">
          <div className="section-heading">
            <div>
              <div className="section-eyebrow">{text.sectionEyebrow}</div>
              <h2>{text.sectionTitle}</h2>
            </div>
            <p>{text.sectionDescription}</p>
          </div>

          <div className="solutions-grid">
            {solutions[language].map((solution) => {
              const SolutionIcon = solution.icon;
              return (
              <article className="solution-card" key={solution.number}>
                <div className="solution-card-top">
                  <span className="solution-icon" aria-hidden="true"><SolutionIcon /></span>
                  <span className="solution-number">{solution.number}</span>
                </div>
                <h3>{solution.title}</h3>
                <p>{solution.description}</p>
                <button
                  className="solution-link"
                  type="button"
                  onClick={() => handleOfferClick(solution.family)}
                >
                  {solution.detail} <span aria-hidden="true"><FiArrowUpRight /></span>
                </button>
              </article>
              );
            })}
          </div>
        </div>
      </section>

      <WhyChoose language={language} />

      <section className="contact-section section-anchor" id="contact">
        <div className="contact-panel">
          <div>
            <div className="section-eyebrow">{text.contactEyebrow}</div>
            <h2>{text.contactTitle}</h2>
            <p>{text.contactDescription}</p>
          </div>
          <a className="contact-button" href="mailto:wecare@africaventuregroup.com">
            {text.contactLink} <span aria-hidden="true"><FiArrowUpRight /></span>
          </a>
        </div>
        <div className="contact-details">
          <div className="contact-overview">
            <h3>{text.contactOverviewTitle}</h3>
            {text.contactOverviewParagraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <form
            className="contact-form"
            aria-label={text.contactFormTitle}
            onSubmit={handleContactSubmit}
            onChange={() => setContactSubmitStatus('')}
          >
            <h3>{text.contactFormTitle}</h3>
            <label className="contact-field">
              <span>{text.contactFirstName}</span>
              <input name="firstName" type="text" autoComplete="given-name" maxLength="80" required />
            </label>
            <label className="contact-field">
              <span>{text.contactLastName}</span>
              <input name="lastName" type="text" autoComplete="family-name" maxLength="80" required />
            </label>
            <label className="contact-field">
              <span>{text.contactPhone}</span>
              <input name="phone" type="tel" autoComplete="tel" maxLength="40" required />
            </label>
            <label className="contact-field">
              <span>{text.contactCompany}</span>
              <input name="company" type="text" autoComplete="organization" maxLength="120" />
            </label>
            <label className="contact-field contact-field-wide">
              <span>{text.contactEmail}</span>
              <input name="email" type="email" autoComplete="email" maxLength="254" required />
            </label>
            <label className="contact-field contact-field-wide">
              <span>{text.contactMessage}</span>
              <textarea name="message" rows="5" maxLength="3000" required />
            </label>
            <button className="contact-submit contact-field-wide" type="submit">
              {text.contactSend} <span aria-hidden="true"><FiArrowUpRight /></span>
            </button>
            {contactSubmitStatus && (
              <p className="contact-submit-status" role="status">
                {contactSubmitStatus}
              </p>
            )}
          </form>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand-column">
            <a className="footer-brand" href="#accueil">
              <img src={`${process.env.PUBLIC_URL}/favicon.svg`} alt="" aria-hidden="true" />
              <span className="footer-brand-name">Professional<span>Mail</span></span>
            </a>
            <p>{text.footerTagline}</p>
          </div>
          <nav className="footer-column" aria-label={text.footerQuickLinks}>
            <h2>{text.footerQuickLinks}</h2>
            <a href="#accueil">{text.footerHome}</a>
            <a href="#solutions">{text.footerAbout}</a>
            <a href="#avantages">{text.footerWhyUs}</a>
            <a href="#contact">{text.footerContact}</a>
          </nav>
          <div className="footer-column footer-partner-column">
            <h2>{text.footerPartners}</h2>
            <p className="footer-contact-line">
              <span aria-hidden="true"><FiMapPin /></span>
              <span>{text.footerPartnerLocation}</span>
            </p>
            <a className="footer-contact-line" href={`tel:${text.footerPartnerPhone.replace(/\s/g, '')}`}>
              <span aria-hidden="true"><FiPhone /></span>
              <span>{text.footerPartnerPhone}</span>
            </a>
            <a className="footer-contact-line" href={`mailto:${text.footerPartnerEmail}`}>
              <span aria-hidden="true"><FiMail /></span>
              <span>{text.footerPartnerEmail}</span>
            </a>
          </div>
          <div className="footer-column">
            <h2>{text.footerCoordinates}</h2>
            <p className="footer-contact-line">
              <span aria-hidden="true"><FiMapPin /></span>
              <span>{text.footerAddress}</span>
            </p>
            <div className="footer-contact-line footer-multiple-phones">
              <span aria-hidden="true"><FiPhone /></span>
              <span><a href="tel:+2250747496331">+225 07 47 49 63 31</a><a href="tel:+2250546110956">+225 05 46 11 09 56</a><a href="tel:+237699919990">+237 6 999 1 999 0</a><a href="tel:+237650361888">+237 650 361 888</a></span>
            </div>
            <a className="footer-contact-line" href={`mailto:${text.footerEmail}`}>
              <span aria-hidden="true"><FiMail /></span>
              <span>{text.footerEmail}</span>
            </a>
            <a className="footer-contact-line" href={`https://wa.me/${WHATSAPP_PHONE}`} target="_blank" rel="noreferrer">
              <span aria-hidden="true"><FiMessageCircle /></span>
              <span>{text.footerWhatsapp}</span>
            </a>
            <p className="footer-contact-line footer-regional-locations">
              <span aria-hidden="true"><FiMapPin /></span>
              <span>{text.footerRegionalLocations}</span>
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} ProfessionalMail</span>
        </div>
      </footer>
      <a
        className="floating-whatsapp"
        href={`https://wa.me/${WHATSAPP_PHONE}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Contact us on WhatsApp"
      >
        <span className="floating-whatsapp-icon" aria-hidden="true">
          <svg viewBox="0 0 32 32" focusable="false">
            <path d="M16 3.2a12.2 12.2 0 0 0-10.4 18.6L4 28l6.4-1.7A12.2 12.2 0 1 0 16 3.2Zm0 22.1c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.8 1 1-3.7-.3-.4A9.9 9.9 0 1 1 16 25.3Zm5.4-7.4c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1.1 1-1.1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.2-.3-.3-.6-.4Z" />
          </svg>
        </span>
      </a>
    </>
  );
}

export default Home;
