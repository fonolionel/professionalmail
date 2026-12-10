import { useEffect, useState } from 'react';
import { FiArrowLeft, FiArrowRight, FiArrowUpRight, FiCheck } from 'react-icons/fi';
import './WhyChoose.css';
import localSupportImage from '../assets/images/carousel-local-support.jpg';
import digitalToolsImage from '../assets/images/carousel-digital-tools.jpg';
import businessGrowthImage from '../assets/images/carousel-business-growth.jpg';

const content = {
  fr: {
    badge: 'PENSÉ AU CAMEROUN',
    title: <>Le bon partenaire<br />fait toute la différence.</>,
    intro: 'Votre activité mérite des outils numériques fiables et un accompagnement qui comprend vos réalités.',
    detail: 'Africa Venture Group, basé à Douala, vous aide à explorer des solutions pour votre présence en ligne, votre messagerie et le développement de votre activité.',
    points: [
      'Un contact local pour vous guider dans vos choix.',
      'Des services numériques réunis au même endroit.',
      'Des solutions que vous pouvez choisir selon vos priorités.',
    ],
    link: 'Parlons de votre projet',
    carouselLabel: 'Pourquoi choisir ProfessionalMail',
    previous: 'Diapositive précédente',
    next: 'Diapositive suivante',
    goToSlide: 'Aller à la diapositive',
    slides: [
      {
        image: localSupportImage,
        alt: 'Une femme d’affaires présente des graphiques analytiques à son collègue.',
        category: 'ACCOMPAGNEMENT LOCAL',
        title: 'Un interlocuteur à vos côtés',
        description: 'Notre équipe à Douala peut vous aider à choisir les services utiles, comprendre les étapes et préparer leur mise en place.',
      },
      {
        image: digitalToolsImage,
        alt: 'Illustration de services numériques professionnels.',
        category: 'VOS OUTILS NUMÉRIQUES',
        title: 'Les essentiels pour votre activité',
        description: 'E-mail professionnel, domaines, Business Space, hébergement et services web : explorez différentes solutions pour votre entreprise.',
      },
      {
        image: businessGrowthImage,
        alt: 'Des collègues échangent autour d’un projet dans un bureau.',
        category: 'À VOTRE MESURE',
        title: 'Choisissez selon vos priorités',
        description: 'Démarrez avec les services dont vous avez besoin et faites évoluer vos choix au rythme de vos projets et de votre activité.',
      },
    ],
  },
  en: {
    badge: 'BUILT WITH CAMEROON IN MIND',
    title: <>The right partner<br />makes all the difference.</>,
    intro: 'Your business deserves reliable digital tools and support that understands your needs.',
    detail: 'Africa Venture Group, based in Douala, helps you explore solutions for your online presence, business email and the growth of your company.',
    points: [
      'A local contact to guide your choices.',
      'Digital services brought together in one place.',
      'Solutions you can select based on your priorities.',
    ],
    link: 'Tell us about your project',
    carouselLabel: 'Why choose ProfessionalMail',
    previous: 'Previous slide',
    next: 'Next slide',
    goToSlide: 'Go to slide',
    slides: [
      {
        image: localSupportImage,
        alt: 'A businesswoman presents analytical charts to her colleague.',
        category: 'LOCAL SUPPORT',
        title: 'A real person on your side',
        description: 'Our team in Douala can help you choose useful services, understand the steps and prepare for getting started.',
      },
      {
        image: digitalToolsImage,
        alt: 'Image illustrating professional digital services.',
        category: 'YOUR DIGITAL TOOLS',
        title: 'The essentials for your business',
        description: 'Professional email, domains, Business Space, hosting and web services: explore different solutions for your company.',
      },
      {
        image: businessGrowthImage,
        alt: 'Colleagues discussing a project in an office.',
        category: 'MADE TO FIT',
        title: 'Choose what matters to you',
        description: 'Start with the services you need and adjust your choices as your projects and business evolve.',
      },
    ],
  },
};

function WhyChoose({ language }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const text = content[language];
  const slide = text.slides[activeSlide];
  const slideCount = text.slides.length;

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mediaQuery) {
      return undefined;
    }

    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener('change', updatePreference);
    return () => mediaQuery.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    if (autoplayPaused || prefersReducedMotion) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      setActiveSlide((currentSlide) => (currentSlide + 1) % slideCount);
    }, 5000);
    return () => window.clearInterval(timerId);
  }, [autoplayPaused, prefersReducedMotion, slideCount]);

  const showSlide = (index) => {
    setActiveSlide((index + slideCount) % slideCount);
  };

  return (
    <section className="why-section section-anchor" id="avantages">
      <div className="why-inner">
        <div className="why-copy">
          <div className="why-badge"><span>CM</span> {text.badge}</div>
          <h2>{text.title}</h2>
          <p className="why-intro">{text.intro}</p>
          <p className="why-detail">{text.detail}</p>
          <ul className="why-points">
            {text.points.map((point) => (
              <li key={point}><span aria-hidden="true"><FiCheck /></span>{point}</li>
            ))}
          </ul>
          <a className="why-link" href="#contact">
            {text.link} <span aria-hidden="true"><FiArrowUpRight /></span>
          </a>
        </div>

        <div
          className="why-carousel"
          role="region"
          aria-label={text.carouselLabel}
          onMouseEnter={() => setAutoplayPaused(true)}
          onMouseLeave={() => setAutoplayPaused(false)}
          onFocusCapture={() => setAutoplayPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setAutoplayPaused(false);
            }
          }}
        >
          <div
            className="why-carousel-image-wrap"
          >
            <div
              className="why-carousel-track"
              style={{ transform: `translateX(-${activeSlide * 100}%)` }}
            >
              {text.slides.map((item, index) => (
                <div
                  className="why-carousel-slide"
                  key={item.category}
                  role="group"
                  aria-roledescription={language === 'en' ? 'slide' : 'diapositive'}
                  aria-label={`${index + 1} / ${slideCount}`}
                  aria-hidden={index !== activeSlide}
                >
                  <img className="why-carousel-image" src={item.image} alt={item.alt} />
                  <span className="why-slide-category">{item.category}</span>
                </div>
              ))}
            </div>
            <div className="why-carousel-controls">
              <button
                type="button"
                aria-label={text.previous}
                onClick={() => showSlide(activeSlide - 1)}
              >
                <FiArrowLeft aria-hidden="true" />
              </button>
              <span className="why-slide-count">
                {String(activeSlide + 1).padStart(2, '0')} / {String(slideCount).padStart(2, '0')}
              </span>
              <button
                type="button"
                aria-label={text.next}
                onClick={() => showSlide(activeSlide + 1)}
              >
                <FiArrowRight aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="why-slide-copy" aria-live="polite">
            <h3>{slide.title}</h3>
            <p>{slide.description}</p>
          </div>

          <div className="why-slide-dots" aria-label={text.carouselLabel}>
            {text.slides.map((item, index) => (
              <button
                key={item.category}
                type="button"
                aria-label={`${text.goToSlide} ${index + 1}`}
                aria-current={index === activeSlide ? 'true' : undefined}
                onClick={() => showSlide(index)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default WhyChoose;
