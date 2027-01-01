import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { useStorefrontNav } from './nav';
import {
  buildCategoryTree, DEPT_SHORTCUTS, HERO_SLIDES, POPULAR_SUBCATS, PROMOS,
} from './site';
import type { StorefrontCategory } from '@/types';

function HeroSlider() {
  const nav = useStorefrontNav();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || HERO_SLIDES.length < 2) return undefined;
    const id = window.setInterval(() => setIndex((value) => (value + 1) % HERO_SLIDES.length), 6500);
    return () => window.clearInterval(id);
  }, [paused]);

  return (
    <div className="hero-slider" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {HERO_SLIDES.map((item, i) => (
        <div key={item.id} className={`hero-slide ${i === index ? 'is-active' : ''}`} aria-hidden={i !== index}>
          <div className="hero-slide__text">
            <span className="hero-slide__eyebrow">{item.eyebrow}</span>
            <h1 className="hero-slide__title">{item.title}</h1>
            <p className="hero-slide__subtitle">{item.subtitle}</p>
            <div className="hero-slide__price">
              <span className="hero-slide__from">{item.pricePrefix}</span>
              <span className="hero-slide__amount">Sh {item.price}</span>
            </div>
            <button
              type="button"
              className="btn btn--primary hero-slide__cta"
              tabIndex={i === index ? 0 : -1}
              onClick={() => (item.category ? nav.goCategory(item.category) : nav.goAll())}
            >
              {item.cta}
            </button>
          </div>
          <div className="hero-slide__media">
            <img src={item.image} alt={i === index ? item.title : ''} />
          </div>
        </div>
      ))}
      <button
        type="button"
        className="hero-slider__nav hero-slider__nav--prev"
        onClick={() => setIndex((index - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
        aria-label="Previous slide"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        className="hero-slider__nav hero-slider__nav--next"
        onClick={() => setIndex((index + 1) % HERO_SLIDES.length)}
        aria-label="Next slide"
      >
        <ChevronRight size={20} />
      </button>
      <div className="hero-slider__dots">
        {HERO_SLIDES.map((item, i) => (
          <button
            key={item.id}
            type="button"
            className={i === index ? 'is-active' : ''}
            onClick={() => setIndex(i)}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

function DepartmentsPanel({ categories }: { categories: StorefrontCategory[] }) {
  const nav = useStorefrontNav();
  const [searchParams] = useSearchParams();
  const activeCategory = searchParams.get('category');
  const activeOnSale = searchParams.get('on_sale') === '1';
  const tree = buildCategoryTree(categories);
  const popular = POPULAR_SUBCATS.map((slug) => tree.bySlug(slug)).filter(Boolean) as StorefrontCategory[];

  const click = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    target: { category?: string | null; onSale?: boolean; featured?: boolean },
  ) => {
    event.preventDefault();
    if (target.onSale) nav.goOnSale();
    else if (target.category) nav.goCategory(target.category);
    else nav.goAll();
  };

  return (
    <aside className="departments" id="departments-panel">
      <ul>
        {DEPT_SHORTCUTS.map((shortcut) => (
          <li key={shortcut.label}>
            <a
              href="#products"
              className={shortcut.onSale && activeOnSale ? 'is-current' : ''}
              onClick={(event) => click(event, shortcut)}
            >
              <span>{shortcut.label}</span>
              {shortcut.onSale ? <ChevronRight size={15} className="departments__arrow" /> : null}
            </a>
          </li>
        ))}
        {tree.departments.map((department) => (
          <li key={department.id}>
            <a
              href="#products"
              className={activeCategory === department.slug ? 'is-current' : ''}
              onClick={(event) => click(event, { category: department.slug })}
            >
              <span>{department.name}</span>
              {tree.childrenOf(department.id).length > 0 ? (
                <ChevronRight size={15} className="departments__arrow" />
              ) : null}
            </a>
          </li>
        ))}
        {popular.map((child) => (
          <li key={child.id}>
            <a
              href="#products"
              className={activeCategory === child.slug ? 'is-current' : ''}
              onClick={(event) => click(event, { category: child.slug })}
            >
              <span>{child.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export default function StorefrontHero({ categories }: { categories: StorefrontCategory[] }) {
  const nav = useStorefrontNav();

  return (
    <section className="hero-section">
      <div className="container">
        <div className="hero-grid">
          <DepartmentsPanel categories={categories} />
          <HeroSlider />
        </div>

        <div className="promo-grid">
          {PROMOS.map((promo) => (
            <a
              key={promo.id}
              href="#products"
              className="promo"
              onClick={(event) => {
                event.preventDefault();
                if (promo.onSale) nav.goOnSale();
                else if (promo.category) nav.goCategory(promo.category);
                else nav.goAll();
              }}
            >
              <img src={promo.image} alt="" className="promo__img" />
              <div className="promo__text">
                {promo.lines.map((line, i) => (
                  <span key={line} className={i === promo.strongLine ? 'promo__strong' : ''}>{line}</span>
                ))}
                {promo.extra ? <span className="promo__extra">{promo.extra}</span> : null}
                <span className="promo__action">{promo.action} <ArrowRight size={14} /></span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
