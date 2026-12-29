import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Menu, X } from 'lucide-react';
import { buildWhatsAppUrl, site } from '../../config/site';
import { useBooking } from '../../lib/bookingContext';
import { InstagramIcon, TikTokIcon, WhatsAppIcon } from '../Icons';
import { MoonPhases } from '../Ornaments';

/**
 * Seções observadas pelo scrollspy. Catálogo e agendamento são a mesma
 * seção (#consultas); qual link fica aceso depende da visão aberta.
 */
const SPY_IDS = ['inicio', 'regras', 'consultas', 'sobre'];
const NAV_IDS = new Set(site.nav.map((item) => item.id));

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('inicio');
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { view, openBooking, openCatalog } = useBooking();

  /** "Consultas" e "Agendar" apontam para a mesma seção, cada um abre uma visão. */
  const activeNav = active === 'consultas' ? (view === 'booking' ? 'agendar' : 'consultas') : active;
  const handleNav = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (id === 'consultas') {
      event.preventDefault();
      openCatalog();
    } else if (id === 'agendar') {
      event.preventDefault();
      openBooking();
    }
  };

  /* Fundo do header ao rolar */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Scrollspy */
  useEffect(() => {
    const sections = SPY_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (!sections.length || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          setActive(NAV_IDS.has(id) ? id : '');
        }
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const closeMenu = useCallback(() => setOpen(false), []);

  /* Trava rolagem, ESC e foco enquanto o menu mobile está aberto */
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onBreakpoint = () => {
      if (desktop.matches) closeMenu();
    };
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onBreakpoint);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onBreakpoint);
      toggleRef.current?.focus({ preventScroll: true });
    };
  }, [open, closeMenu]);

  const whatsappUrl = buildWhatsAppUrl();

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500 ${
        scrolled
          ? 'border-b border-silver/20 bg-ink/88 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.95)] backdrop-blur-md'
          : 'border-b border-transparent bg-gradient-to-b from-ink/90 via-ink/45 to-transparent'
      }`}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:h-24">
        {/* Marca */}
        <a
          href="#inicio"
          aria-label={`${site.brand.name} — voltar ao início`}
          className="group flex shrink-0 items-center gap-3.5 rounded-sm sm:gap-4"
        >
          <span className="relative inline-flex h-14 w-14 shrink-0 items-center justify-center sm:h-16 sm:w-16 lg:h-[4.5rem] lg:w-[4.5rem]">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-silver/25 bg-[radial-gradient(circle_at_50%_45%,rgba(107,22,27,0.85)_0%,rgba(58,12,14,0.4)_55%,transparent_78%)]"
            />
            <img
              src="/images/logo-oficial.webp"
              alt=""
              width={56}
              height={56}
              className="relative h-[88%] w-[88%] object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] transition-transform duration-700 ease-out group-hover:rotate-[14deg]"
            />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-[1.75rem] leading-none tracking-[0.04em] text-bone sm:text-[1.9rem] lg:text-[2.05rem]">
              Mayra
            </span>
            <span className="mt-1.5 font-serif text-[0.88rem] italic tracking-[0.2em] text-silver-light sm:text-[0.95rem]">
              de Mulambo
            </span>
          </span>
        </a>

        {/* Navegação desktop */}
        <nav aria-label="Navegação principal" className="hidden items-center gap-9 lg:flex">
          {site.nav.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(event) => handleNav(event, item.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`relative py-2 font-serif text-[1.22rem] font-medium tracking-[0.04em] transition-colors duration-300 ${
                  isActive ? 'text-bone' : 'text-silver-light hover:text-bone'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-0.5 left-1/2 h-px -translate-x-1/2 bg-gradient-to-r from-transparent via-parchment/80 to-transparent transition-all duration-500 ${
                    isActive ? 'w-8 opacity-100' : 'w-0 opacity-0'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-[7px] left-1/2 h-1 w-1 -translate-x-1/2 rotate-45 bg-parchment transition-opacity duration-500 ${
                    isActive ? 'opacity-90' : 'opacity-0'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openBooking()}
            className="btn btn-primary hidden !px-6 !py-3.5 !text-[0.84rem] lg:inline-flex"
          >
            <CalendarDays className="h-[1.1rem] w-[1.1rem]" strokeWidth={1.6} aria-hidden="true" />
            Agendar
          </button>

          {/* Botão do menu mobile */}
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Abrir menu de navegação"
            aria-expanded={open}
            aria-controls="menu-mobile"
            className="-mr-2 inline-flex h-12 w-12 items-center justify-center rounded-sm text-bone transition-colors hover:text-parchment lg:hidden"
          >
            <Menu className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Menu mobile (em portal, fora do header com backdrop-filter) */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
        {open && (
          <motion.div
            key="menu-mobile"
            id="menu-mobile"
            className="fixed inset-0 z-[80] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label="Fechar menu"
              onClick={closeMenu}
              className="absolute inset-0 h-full w-full cursor-default bg-ink/80 backdrop-blur-sm"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Menu de navegação"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-0 flex h-full w-full max-w-[22rem] flex-col overflow-y-auto overscroll-contain border-l border-silver/20 bg-[#100a08] px-7 pb-10 pt-5 shadow-[-30px_0_60px_-20px_rgba(0,0,0,0.95)]"
            >
              <div className="flex items-center justify-between">
                <span className="font-serif text-[0.84rem] font-semibold uppercase tracking-[0.32em] text-silver-light">
                  Navegação
                </span>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={closeMenu}
                  aria-label="Fechar menu"
                  className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-sm text-bone transition-colors hover:text-parchment"
                >
                  <X className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              <MoonPhases className="mt-3 h-[1.1rem] w-[11.5rem] text-parchment/65" />

              <nav aria-label="Navegação principal (mobile)" className="mt-5">
                <ul className="flex flex-col">
                  {site.nav.map((item) => (
                    <li key={item.id} className="border-b border-silver/10">
                      <a
                        href={`#${item.id}`}
                        onClick={(event) => {
                          handleNav(event, item.id);
                          closeMenu();
                        }}
                        aria-current={activeNav === item.id ? 'location' : undefined}
                        className="group flex items-center justify-between py-4"
                      >
                        <span
                          className={`font-serif text-[2rem] leading-[1.15] transition-colors ${
                            activeNav === item.id ? 'text-parchment' : 'text-bone group-hover:text-parchment'
                          }`}
                        >
                          {item.label}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rotate-45 border border-parchment/70 transition-opacity duration-300 ${
                            activeNav === item.id ? 'opacity-90' : 'opacity-0'
                          }`}
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  openBooking();
                }}
                className="btn btn-primary mt-8 w-full"
              >
                <CalendarDays className="h-[1.1rem] w-[1.1rem]" strokeWidth={1.6} aria-hidden="true" />
                {site.booking.mobileMenuCta}
              </button>

              <div className="mt-7 space-y-3.5 font-serif text-[1.2rem] text-silver-light">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-ornate flex items-center gap-2.5"
                >
                  <WhatsAppIcon className="h-[1.1rem] w-[1.1rem] shrink-0 text-silver" />
                  {site.contact.whatsappDisplay}
                </a>
                {site.contact.instagramUrl && (
                  <a
                    href={site.contact.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-ornate flex items-center gap-2.5"
                  >
                    <InstagramIcon className="h-[1.1rem] w-[1.1rem] shrink-0 text-silver" />
                    {site.contact.instagramHandle || 'Instagram'}
                  </a>
                )}
                {site.contact.tiktokUrl && (
                  <a
                    href={site.contact.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-ornate flex items-center gap-2.5"
                  >
                    <TikTokIcon className="h-[1.1rem] w-[1.1rem] shrink-0 text-silver" />
                    {site.contact.tiktokHandle || 'TikTok'}
                  </a>
                )}
              </div>

              <img
                src="/images/logo-oficial.webp"
                alt=""
                width={220}
                height={220}
                loading="lazy"
                className="pointer-events-none mt-auto ml-auto -mb-5 -mr-4 h-36 w-36 object-contain opacity-[0.1]"
              />
            </motion.div>
          </motion.div>
        )}
        </AnimatePresence>,
        document.body,
      )}
    </header>
  );
}
