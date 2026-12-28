import { site } from '../../config/site';
import { Candles } from '../Candles';
import { Reveal } from '../Reveal';
import { SectionHeading } from '../Ornaments';

export function About() {
  const { about } = site;
  const hasPhoto = about.photo.trim().length > 0;

  return (
    <section
      id="sobre"
      aria-labelledby="sobre-titulo"
      className="relative overflow-hidden bg-ink py-24 sm:py-28 lg:py-36"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-silver/25 to-transparent"
      />
      {/* Atmosfera de fundo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(65%_55%_at_16%_42%,rgba(58,12,14,0.42)_0%,transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(45%_45%_at_94%_8%,rgba(60,36,35,0.26)_0%,transparent_70%)]" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
        {/* Placa-retrato em arco gótico */}
        <Reveal className="order-2 lg:order-1 lg:col-span-5">
          <div className="relative mx-auto w-full max-w-[340px] sm:max-w-[390px] lg:max-w-[420px]">
            <div className="relative mb-14">
              <div className="relative aspect-[4/5]">
                {/* Halo atrás da placa */}
                <div
                  aria-hidden="true"
                  className="anim-glow absolute -inset-6 -z-10 rounded-t-full rounded-b-2xl bg-[radial-gradient(60%_50%_at_50%_55%,rgba(120,28,24,0.42),transparent_70%)] blur-2xl"
                />

                <figure className="absolute inset-0 rounded-t-[999px] rounded-b-[8px] border border-silver/30 bg-[linear-gradient(180deg,rgba(60,36,35,0.5),rgba(18,11,9,0.92))] p-2.5 shadow-[0_45px_90px_-45px_rgba(0,0,0,0.95)]">
                  <div className="relative h-full w-full overflow-hidden rounded-t-[999px] rounded-b-[4px] border border-silver/20 bg-[radial-gradient(120%_75%_at_50%_24%,#3a0c0e_0%,#1e1211_55%,#0f0a09_100%)]">
                    {hasPhoto ? (
                      <img
                        src={about.photo}
                        alt={about.photoAlt}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <>
                        <img
                          src="/images/sigilo-astral.webp"
                          alt=""
                          width={800}
                          height={803}
                          loading="lazy"
                          decoding="async"
                          className="anim-spin-slow-reverse absolute left-1/2 top-[42%] h-[92%] w-[92%] -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.14]"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-[radial-gradient(58%_42%_at_50%_42%,rgba(150,38,38,0.34),transparent_72%)]"
                        />
                        <img
                          src="/images/sigilo.webp"
                          alt={`Selo da marca ${site.brand.name} em prata envelhecida`}
                          width={900}
                          height={901}
                          loading="lazy"
                          decoding="async"
                          className="absolute left-1/2 top-[42%] h-[62%] w-[62%] -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_20px_34px_rgba(0,0,0,0.85)]"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0f0a09] via-[#0f0a09]/75 to-transparent"
                        />
                      </>
                    )}
                  </div>
                  <figcaption className="sr-only">
                    {hasPhoto ? about.photoAlt : `Selo da marca ${site.brand.name}`}
                  </figcaption>
                </figure>

                {/* Pequeno losango no topo do arco */}
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-parchment/70 bg-ink"
                />

                {/* Velas procedurais na base */}
                <Candles className="pointer-events-none absolute -bottom-[10%] left-1/2 z-10 w-[92%] max-w-none -translate-x-1/2 drop-shadow-[0_14px_22px_rgba(0,0,0,0.55)]" />
              </div>
            </div>
          </div>
        </Reveal>

        {/* Texto editorial */}
        <div className="order-1 lg:order-2 lg:col-span-7">
          <Reveal>
            <SectionHeading align="left" id="sobre-titulo" title={about.title} />
          </Reveal>

          <Reveal delay={0.08}>
            <p className="mt-8 text-pretty font-serif text-[1.6rem] italic leading-snug text-bone sm:text-[1.9rem]">
              {about.lead}
            </p>

            <div className="mt-5 space-y-5">
              {about.paragraphs.map((paragraph, index) => (
                <p
                  key={index}
                  className="max-w-2xl text-pretty text-[1.22rem] leading-relaxed text-silver-light sm:text-[1.38rem]"
                >
                  {paragraph}
                </p>
              ))}
            </div>

            {/* Assinatura */}
            <div className="mt-10 flex items-center gap-4">
              <span
                aria-hidden="true"
                className="hidden h-px w-14 bg-gradient-to-r from-silver/80 to-transparent sm:block"
              />
              <span className="font-blackletter text-[2rem] leading-none text-parchment/90 shadow-[0_2px_10px_rgba(0,0,0,0.6)] sm:text-[2.3rem]">
                {site.brand.name}
              </span>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
