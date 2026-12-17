import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { Facebook, Instagram, Mail, MapPin, Phone, SquareX } from "lucide-react";
import { useRef, useState } from "react";
import {
  ADDRESS, BASE_URL, CONTACT_EMAIL, CONTACT_PHONE, EXTERNAL_SITE, NAV_LINKS, PHONE_URL, SITE_NAME,
} from "@/utils/site";

function Logo({ priority = false }) {
  return (
    <a className="site-logo" href={EXTERNAL_SITE + "/"}>
      <Image src="/img/logo-lespritbouillon.svg" width={120} height={120} alt={SITE_NAME + " — accueil du restaurant"} priority={priority} unoptimized />
    </a>
  );
}

function NavigationLinks({ links = NAV_LINKS }) {
  return links.map(([label, href]) => <a key={label} href={href}>{label}</a>);
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggle = useRef(null);

  function closeOnEscape(event) {
    if (event.key === "Escape" && menuOpen) {
      setMenuOpen(false);
      toggle.current?.focus();
    }
  }

  return (
    <header className="site-header" onKeyDown={closeOnEscape}>
      <nav className="site-header__desktop" aria-label="Navigation principale">
        <div className="site-header__links"><NavigationLinks links={NAV_LINKS.slice(0, 3)} /></div>
        <Logo priority />
        <div className="site-header__right">
          <div className="site-header__links"><NavigationLinks links={NAV_LINKS.slice(3)} /></div>
          <div className="site-header__reservation"><Link className="site-reserve" href="/reservations">Réserver</Link></div>
        </div>
      </nav>
      <div className="site-header__mobile">
        <Logo />
        <div className="site-header__actions">
          <button type="button" ref={toggle} aria-label="Basculer le menu" aria-expanded={menuOpen} aria-controls="navigation-mobile" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <SquareX size={25} aria-hidden="true" /> : (
              <svg width="25" height="25" viewBox="0 0 25 25" fill="currentColor" aria-hidden="true">
                <rect x="1.5" y="1.5" width="22" height="3" rx=".8" />
                <rect x="1.5" y="7.75" width="22" height="3" rx=".8" />
                <rect x="1.5" y="14.25" width="22" height="3" rx=".8" />
                <rect x="1.5" y="20.5" width="22" height="3" rx=".8" />
              </svg>
            )}
          </button>
          <Link className="site-reserve" href="/reservations" onClick={() => setMenuOpen(false)}>Réserver</Link>
        </div>
        <nav className="site-header__dropdown" id="navigation-mobile" aria-label="Navigation principale" hidden={!menuOpen}>
          <NavigationLinks />
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <section className="site-contact" aria-labelledby="titre-contact">
        <h2 id="titre-contact">Contact</h2>
        <div className="site-contact__links">
          <a href="https://www.google.com/maps/place/L%27Esprit+Bouillon/@45.1595289,1.5316156,17z" ><MapPin aria-hidden="true" />{ADDRESS}</a>
          <a href={PHONE_URL}><Phone aria-hidden="true" />{CONTACT_PHONE}</a>
          <a href={`mailto:${CONTACT_EMAIL}`}><Mail aria-hidden="true" />{CONTACT_EMAIL}</a>
        </div>
      </section>
      <div className="site-footer__body">
        <Logo />
        <div className="site-footer__columns">
          <section>
            <h3>© {new Date().getFullYear()} {SITE_NAME}</h3>
            <a href={`${EXTERNAL_SITE}/politique-de-cookies-ue/`}>Politique de confidentialité</a>
            <a href={`${EXTERNAL_SITE}/mentions-legales/`}>Mentions légales</a>
            <a href={`${EXTERNAL_SITE}/presse/`}>Presse</a>
          </section>
          <section>
            <h3>Nos horaires</h3>
            <p>Lundi, Jeudi et Vendredi<br />12h - 14h &amp; 19h - 21h30</p>
            <p>Samedi et Dimanche<br />12h - 14h &amp; 19h - 22h30</p>
            <p className="site-footer__closed">Mardi et Mercredi fermés</p>
          </section>
          <section>
            <h3>Suivez-nous</h3>
            <div className="site-social">
              <a href="https://www.facebook.com/profile.php?id=61590738041703" aria-label="Facebook"><Facebook aria-hidden="true" /></a>
              <a href="https://www.instagram.com/lesprit_bouillon/" aria-label="Instagram"><Instagram aria-hidden="true" /></a>
            </div>
          </section>
        </div>
      </div>
      <div className="site-footer__credit">
        <a href="https://gusto-manager.com" target="_blank" rel="noreferrer">
          Propulsé par Gusto Manager
        </a>
      </div>
    </footer>
  );
}

export default function SiteLayout({ title, children, technical = false }) {
  const pageTitle = technical ? `${title} — ${SITE_NAME}` : `${title} - L'esprit Bouillon`;

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content="Réservez votre table à L’Esprit Bouillon, à Brive-la-Gaillarde." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/img/logo-lespritbouillon.svg" />
        {technical ? <meta name="robots" content="noindex, nofollow" /> : BASE_URL && <link rel="canonical" href={`${BASE_URL}/reservations`} />}
      </Head>
      <a className="site-skip" href="#content">Passer au contenu principal</a>
      <Header />
      <main id="content">
        <div className={`site-hero${technical ? " site-hero--compact" : ""}`}>
          <Image src="/img/salle-esprit-bouillon.webp" fill sizes="100vw" alt="" priority />
          <h1>{title}</h1>
        </div>
        {children}
      </main>
      <Footer />
    </>
  );
}
