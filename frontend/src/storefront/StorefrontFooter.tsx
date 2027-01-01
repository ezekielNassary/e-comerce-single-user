import { Link } from 'react-router-dom';
import { Headphones, Facebook, Instagram, Linkedin, Twitter, Youtube } from 'lucide-react';
import { BRANDS, buildCategoryTree, PAYMENT_IMAGE, SITE } from './site';
import type { StorefrontCategory } from '@/types';

interface FooterProps {
  categories: StorefrontCategory[];
  onCategory: (slug: string | null) => void;
  onOnSale: () => void;
  onOnAll: () => void;
}

const SOCIAL_ICONS = { facebook: Facebook, instagram: Instagram, twitter: Twitter, linkedin: Linkedin, youtube: Youtube };

export default function StorefrontFooter({ categories, onCategory, onOnSale, onOnAll }: FooterProps) {
  const tree = buildCategoryTree(categories);
  const subcats = categories
    .filter((category) => category.parentId !== null)
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name))
    .slice(0, 10);
  const findItFast = [...tree.departments, ...subcats];

  return (
    <>
      <section className="footer-products" id="brands">
        <div className="container">
          <div className="brands__row">
            {BRANDS.map((brand) => (
              <span key={brand.name} className="brands__item" title={brand.name}>
                <img src={brand.image} alt={brand.name} loading="lazy" />
              </span>
            ))}
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container site-footer__grid">
          <div className="site-footer__col site-footer__col--brand">
            <Link to="/" className="logo" aria-label="IKI Group — House of Quality">
              <img src="/iki-logo.png" alt="IKI Group" className="logo__img" />
              <span className="logo__sub">GROUP</span>
            </Link>
            <div className="support-box">
              <span className="support-box__icon"><Headphones size={30} /></span>
              <div>
                <small>Got questions? Call us!</small>
                <a href={`tel:${SITE.phone.replace(/\s+/g, '')}`} className="support-box__phone">{SITE.phone}</a>
              </div>
            </div>
            <h4 className="site-footer__heading">Contact info</h4>
            <p className="site-footer__address">{SITE.address}</p>
            <p className="site-footer__address">{SITE.email} · {SITE.phoneAlt}</p>
            <div className="socials">
              <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
                <Headphones size={17} />
              </a>
              <a href={`https://www.instagram.com/${SITE.instagram}/`} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                <Instagram size={17} />
              </a>
              {(['facebook', 'twitter', 'linkedin', 'youtube'] as const).map((name) => {
                const Icon = SOCIAL_ICONS[name];
                return (
                  <a key={name} href="#brands" aria-label={name} onClick={(event) => event.preventDefault()}>
                    <Icon size={17} />
                  </a>
                );
              })}
            </div>
          </div>

          <div className="site-footer__col">
            <h4 className="site-footer__heading">Find it Fast</h4>
            <div className="site-footer__links2">
              {findItFast.map((category) => (
                <a
                  key={category.id}
                  href="#products"
                  onClick={(event) => {
                    event.preventDefault();
                    onCategory(category.slug);
                  }}
                >
                  {category.name}
                </a>
              ))}
              <a
                href="#products"
                onClick={(event) => {
                  event.preventDefault();
                  onOnSale();
                }}
              >
                Value of the Day
              </a>
            </div>
          </div>

          <div className="site-footer__col">
            <h4 className="site-footer__heading">Customer Care</h4>
            <div className="site-footer__links">
              <Link to="/auth/admin/login">Admin login</Link>
              <a
                href="#products"
                onClick={(event) => {
                  event.preventDefault();
                  onOnAll();
                }}
              >
                Featured products
              </a>
              <a
                href="#products"
                onClick={(event) => {
                  event.preventDefault();
                  onOnSale();
                }}
              >
                SuperDeals
              </a>
              <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer">
                Chat on WhatsApp
              </a>
              <a href={`mailto:${SITE.email}`}>Email support</a>
            </div>
          </div>
        </div>
        <div className="copyright">
          <div className="container copyright__inner">
            <span>© {new Date().getFullYear()} <Link to="/">{SITE.name}</Link> — {SITE.tagline} · All Rights Reserved</span>
            <img src={PAYMENT_IMAGE} alt="Accepted payment methods" />
          </div>
        </div>
      </footer>
    </>
  );
}
