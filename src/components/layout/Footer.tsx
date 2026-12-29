import { buildWhatsAppUrl, site } from '../../config/site';
import { useBooking } from '../../lib/bookingContext';
import { InstagramIcon, TikTokIcon, WhatsAppIcon } from '../Icons';
import { MoonPhases } from '../Ornaments';

export function Footer() {
  const year = new Date().getFullYear();
  const whatsappUrl = buildWhatsAppUrl();
  const { instagramUrl, instagramHandle, tiktokUrl, tiktokHandle, whatsappDisplay } = site.contact;
  const { openBooking, openCatalog } = useBooking();

  return (
    <footer className="relative overflow-hidden border-t border-silver/20 bg-[#090504]">
      {/* Fio de luz no topo do rodapé */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-parchment/40 to-transparent"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(60%_90%_at_50%_0%,rgba(58,12,14,0.45)_0%,transparent_70%)]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 pb-8 pt-14 sm:px-8 lg:pt-16">
        <MoonPhases className="mx-auto mb-12 h-5 w-64 text-parchment/60" />

        <div className="grid gap-10 md:grid-cols-12 md:gap-8">
          {/* Marca */}
          <div className="md:col-span-5">
            <a
              href="#inicio"
              aria-label={`${site.brand.name} — voltar ao início`}
              className="group inline-flex items-center gap-4 rounded-sm"
            >
              <img
                src="/images/logo-oficial.webp"
                alt=""
                width={900}
                height={900}
                loading="lazy"
                decoding="async"
                className="h-16 w-16 object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] transition-transform duration-700 group-hover:rotate-[10deg] sm:h-20 sm:w-20"
              />
              <span className="flex flex-col leading-none">
                <span className="font-display text-[1.95rem] leading-none tracking-[0.03em] text-bone sm:text-[2.15rem]">
                  Mayra
                </span>
                <span className="mt-1.5 font-serif text-[1rem] italic tracking-[0.14em] text-silver-light sm:text-[1.08rem]">
                  de Mulambo
                </span>
              </span>
            </a>
            <p className="mt-5 max-w-sm text-pretty text-[1.2rem] leading-relaxed text-silver-light">
              {site.footer.tagline}
            </p>
          </div>

          {/* Navegação */}
          <nav aria-label="Navegação do rodapé" className="md:col-span-4">
            <h2 className="font-serif text-[0.82rem] font-bold uppercase tracking-[0.3em] text-parchment/85">
              Navegação
            </h2>
            <span aria-hidden="true" className="mt-3 block h-px w-10 bg-silver/50" />
            <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3">
              {site.footerNav.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id === 'agendar' ? 'consultas' : item.id}`}
                    onClick={(event) => {
                      if (item.id === 'consultas' || item.id === 'agendar') {
                        event.preventDefault();
                        if (item.id === 'agendar') openBooking();
                        else openCatalog();
                      }
                    }}
                    className="font-serif text-[1.2rem] text-silver-light transition-colors duration-300 hover:text-bone"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contato */}
          <div className="md:col-span-3">
            <h2 className="font-serif text-[0.82rem] font-bold uppercase tracking-[0.3em] text-parchment/85">
              Contato
            </h2>
            <span aria-hidden="true" className="mt-3 block h-px w-10 bg-silver/50" />
            <ul className="mt-5 flex flex-col gap-3.5">
              <li>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-ornate text-[1.2rem]"
                >
                  <WhatsAppIcon className="h-[1.1rem] w-[1.1rem] shrink-0 text-parchment/80" />
                  {whatsappDisplay}
                </a>
              </li>
              {instagramUrl && (
                <li>
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-ornate text-[1.2rem]"
                  >
                    <InstagramIcon className="h-[1.1rem] w-[1.1rem] shrink-0 text-parchment/80" />
                    {instagramHandle || 'Instagram'}
                  </a>
                </li>
              )}
              {tiktokUrl && (
                <li>
                  <a
                    href={tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-ornate text-[1.2rem]"
                  >
                    <TikTokIcon className="h-[1.1rem] w-[1.1rem] shrink-0 text-parchment/80" />
                    {tiktokHandle || 'TikTok'}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Direitos autorais */}
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-silver/12 pt-6 text-center sm:flex-row sm:text-left">
          <p className="text-[1.08rem] text-silver-light">
            © {year} {site.brand.name}. {site.footer.builtNote}
          </p>
          <p className="font-serif text-[0.8rem] uppercase tracking-[0.26em] text-silver-light/85">
            Feito com mistério e cuidado
          </p>
        </div>
      </div>
    </footer>
  );
}
