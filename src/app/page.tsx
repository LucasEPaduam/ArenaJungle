import { getImageProps } from "next/image";
import Link from "next/link";
import { ADDRESS_LINES, BENEFITS, FAQ, MAP_EMBED_URL, MODALITIES, NUMBERS, SCHEDULE, SITE, SPLASH_ENABLED, TESTIMONIALS, WA, type SlotCode } from "@/config/site";
import { Logo } from "@/components/Logo";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { gymJsonLd, jsonLdScript, siteOrigin } from "@/lib/seo";
import { Splash } from "@/components/Splash";
import { loadBase } from "@/lib/services";
import { brl } from "@/lib/validators";

export const dynamic = "force-dynamic";

function Section({ id, eyebrow, title, children, alt = false }: { id?: string; eyebrow: string; title: React.ReactNode; children: React.ReactNode; alt?: boolean }) {
  return (
    <section id={id} className={`scroll-mt-20 py-16 lg:scroll-mt-28 sm:py-24 ${alt ? "bg-surface" : ""}`}>
      <div className="wrap">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="h-display mt-2 max-w-3xl text-4xl sm:text-6xl">{title}</h2>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** Seção "Comunidade" (galeria de fotos). Deixe false enquanto não houver fotos reais. */
const SHOW_COMMUNITY = false;
/** Seção "Depoimentos". Deixe false até a Arena ter alunos e depoimentos autorizados por escrito. */
const SHOW_TESTIMONIALS = false;

const PERIOD_ICON ={ Manhã: "☀️", Tarde: "🌤️", Noite: "🌙" };

/** Conteúdo de uma célula da grade. Em duas linhas, o leitor de tela recebe o nome inteiro. */
function GradeClass({ code }: { code: SlotCode }) {
  if (code === 1)
    return (
      <>
        <span className="sr-only">Cross Training</span>
        <span aria-hidden="true">
          <span className="grade-line">Cross</span>
          <span className="grade-line grade-gold">Training</span>
        </span>
      </>
    );
  if (code === 2) return <span className="grade-mark">Cross Kids</span>;
  if (code === 3) return <span className="grade-mark">Adapt<span className="grade-plus">+</span></span>;
  if (code === 4)
    return (
      <>
        <span className="sr-only">Jungle Aulão</span>
        <span aria-hidden="true" className="grade-event">
          <span className="grade-bolt">⚡</span>
          <span>
            <span className="grade-line">Jungle</span>
            <span className="grade-line">Aulão</span>
          </span>
          <span className="grade-bolt">⚡</span>
        </span>
      </>
    );
  return (
    <>
      <span aria-hidden="true" className="grade-empty">–</span>
      <span className="sr-only">Sem aula</span>
    </>
  );
}

export default async function Home() {
  const { plans, settings } = await loadBase();
  const marquee = [...BENEFITS, ...BENEFITS];
  // Imagem de fundo do hero: versão larga no desktop e recorte centralizado (960 px) no celular.
  // Os arquivos já estão otimizados em public/hero, então não passam pelo otimizador do Next.
  const heroImage = { alt: "", fill: true, priority: true, unoptimized: true, sizes: "100vw" } as const;
  const { props: heroWide } = getImageProps({ ...heroImage, src: "/hero/hero-box-1920.webp" });
  const { props: heroNarrow } = getImageProps({ ...heroImage, src: "/hero/hero-box-960.webp" });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(gymJsonLd(siteOrigin())) }} />
      {SPLASH_ENABLED && <Splash />}
      <SiteHeader />
      <main id="top">
        {/* HERO */}
        <section className="relative overflow-hidden border-b border-line">
          {/* imagem decorativa atrás de tudo (absolute: não empurra o layout) */}
          <picture aria-hidden>
            <source media="(min-width: 768px)" srcSet={heroWide.src} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...heroNarrow} alt="" className="absolute inset-0 size-full object-cover object-[55%_50%] md:object-center" />
          </picture>
          <div className="hero-veil absolute inset-0" aria-hidden />
          <div className="hazard absolute inset-x-0 bottom-0 h-3" aria-hidden />
          <div className="wrap relative grid items-center gap-10 py-14 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="eyebrow">Força individual, energia coletiva</p>
              <h1 className="h-display mt-3 text-5xl min-[400px]:text-6xl sm:text-8xl">
                Treino.<br />Foco.<br /><span className="font-stencil text-brand">Evolução.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg text-muted">
                Treine em comunidade com acompanhamento de perto, turma Kids e modalidades que se encaixam com você. Matricule-se online em cerca de 3 minutos.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href={WA()} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Aula experimental</a>
                <Link href="/cadastro" className="btn btn-ghost">Matricule-se online</Link>
              </div>
            </div>
            <div className="mx-auto w-full max-w-md">
              {/* sem fundo e sem borda: o logo (com transparência) fica direto sobre a imagem do hero */}
              <div className="relative grid aspect-square place-items-center p-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/hero/logo-arena.webp" alt="Arena Jungle — Treino, Foco, Evolução" width={900} height={776} className="h-auto w-full" />
              </div>
            </div>
          </div>
        </section>

        {/* FAIXA DE BENEFÍCIOS */}
        <div className="overflow-hidden border-b border-line bg-olive py-3 text-[#f6f0e0]" aria-label="Benefícios do treino">
          <div className="marquee flex w-max gap-10 whitespace-nowrap">
            {marquee.map((b, i) => (
              <span key={i} className="h-display flex items-center gap-10 text-lg tracking-wide">
                {b} <span className="text-brand" aria-hidden>▌</span>
              </span>
            ))}
          </div>
        </div>

        {/* NÚMEROS */}
        <Section eyebrow="Para todo mundo" title={<>Não existem <span className="text-olive-strong dark:text-brand">restrições</span></>}>
          <div className="grid gap-4 sm:grid-cols-3">
            {NUMBERS.map((n, i) => (
              <div key={i} className="card card-hover p-6">
                <p className="h-display text-6xl text-olive-strong dark:text-brand">{n.value}</p>
                <p className="mt-2 text-sm text-muted">{n.label}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* MODALIDADES */}
        <Section id="modalidades" alt eyebrow="Modalidades" title="Existe um treino que combina com você">
          <div className="grid gap-5 md:grid-cols-3">
            {MODALITIES.map((m) => (
              <article key={m.title} className="card card-hover overflow-hidden">
                {m.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.image} alt={`Treino de ${m.title} na Arena Jungle`} width={800} height={800} loading="lazy" decoding="async"
                    className="block h-44 w-full object-cover object-[50%_40%]" />
                ) : (
                  <div className="photo-ph relative grid h-44 place-items-center"><Logo mark className="h-20 opacity-80" /><span className="absolute bottom-2 right-3 text-[10px] uppercase tracking-widest text-[#f6f0e0]/70">[foto]</span></div>
                )}
                <div className="p-5">
                  <h3 className="h-display text-3xl">{m.title}</h3>
                  <p className="mt-2 text-sm text-muted">{m.text}</p>
                  <ul className="mt-4 flex flex-wrap gap-2">{m.tags.map((t) => <li key={t} className="badge b-pre">{t}</li>)}</ul>
                </div>
              </article>
            ))}
          </div>
        </Section>

        {/* COMO FUNCIONA */}
        <Section eyebrow="Do cadastro ao treino" title="Comece em 3 passos">
          <ol className="grid gap-5 md:grid-cols-3">
            {[
              ["01", "Preencha a ficha online", "Dados, objetivo, saúde e plano. Leva cerca de 3 minutos e pode ser feito do celular."],
              ["02", "Confirme na recepção", "A equipe confirma sua matrícula e a data de entrada. O pagamento pode ser Pix, dinheiro, crédito ou débito."],
              ["03", "Acompanhe na sua área", "Veja plano, vencimento, histórico e chave Pix. Atualize seus dados quando quiser."],
            ].map(([n, t, d]) => (
              <li key={n} className="card card-hover p-6">
                <span className="font-stencil text-5xl text-brand">{n}</span>
                <h3 className="h-display mt-3 text-2xl">{t}</h3>
                <p className="mt-2 text-sm text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </Section>

        {/* PLANOS */}
        <Section id="planos" alt eyebrow="Planos" title="Planos que cabem no seu bolso">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((p) => (
              <article key={p.id} className="card card-hover flex flex-col p-6">
                <h3 className="h-display text-3xl">{p.id}</h3>
                <p className="text-sm text-muted">{p.frequency}</p>
                <p className="mt-5 flex items-baseline gap-1">
                  <span className="h-display text-5xl text-olive-strong dark:text-brand">{brl(p.monthlyValue)}</span>
                  <span className="text-sm text-muted">/mês</span>
                </p>
                {p.cycleMonths > 1 && <p className="mt-1 text-xs text-muted">Cobrado a cada {p.cycleMonths} meses: {brl(p.monthlyValue * p.cycleMonths)}</p>}
                {p.loyaltyMonths > 0 && <p className="mt-1 text-xs text-muted">Desconto de fidelidade de {p.loyaltyMonths} meses · cobrado mês a mês</p>}
                <p className="mt-4 flex-1 text-sm">{p.description}</p>
                <Link href={`/cadastro?plano=${encodeURIComponent(p.id)}`} className="btn btn-primary mt-6">Quero este plano</Link>
              </article>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">Taxa de matrícula única de {brl(settings.enrollmentFee)}, cobrada somente no primeiro pagamento. Valores sujeitos a confirmação da Arena.</p>
        </Section>

        {/* HORÁRIOS */}
        <Section id="horarios" eyebrow="Horários" title="Escolha o seu horário">
          {/* data-theme="dark": o cartão usa as cores escuras nos dois temas */}
          <div className="grade" data-theme="dark">
            <div className="grade-scroll">
              <table className="grade-table" aria-label="Grade de horários">
                <thead>
                  <tr>
                    <th scope="col" className="grade-head grade-time"><span aria-hidden="true">🕒 </span>Horário</th>
                    {SCHEDULE.days.map((d) => <th key={d} scope="col" className="grade-head">{d}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {SCHEDULE.slots.map((s) => (
                    <tr key={s.time}>
                      <th scope="row" className="grade-time">
                        {s.period && (
                          <span className="grade-period"><span aria-hidden="true">{PERIOD_ICON[s.period]} </span>{s.period}</span>
                        )}
                        <span className="grade-hour">{s.time}</span>
                      </th>
                      {s.days.map((v, i) => (
                        <td key={i} className="grade-cell"><GradeClass code={v} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">{SCHEDULE.note}</p>
        </Section>

        {/* COMUNIDADE: oculta até haver fotos reais (troque SHOW_COMMUNITY para true em cima do arquivo) */}
        {SHOW_COMMUNITY && (
          <Section alt eyebrow="Mais que comunidade" title="Treine por resultado. Apaixone-se pelos amigos.">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {["Treino em grupo", "Competições", "Kids", "Pós-treino", "Coaches", "Eventos", "Adapt+", "Resultados"].map((t) => (
                <div key={t} className={`photo-ph relative grid place-items-end overflow-hidden rounded-xl p-3 aspect-square`}>
                  <Logo mark className="absolute inset-0 m-auto h-16 opacity-25" />
                  <span className="relative text-xs font-bold uppercase tracking-widest text-[#f6f0e0]">{t} · [foto]</span>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* DEPOIMENTOS: oculta até haver alunos e depoimentos autorizados (troque SHOW_TESTIMONIALS para true) */}
        {SHOW_TESTIMONIALS && (
          <Section alt={!SHOW_COMMUNITY} eyebrow="Quem treina" title="O que dizem os alunos">
            <div className="grid gap-5 md:grid-cols-3">
              {TESTIMONIALS.map((t, i) => (
                <figure key={i} className="card p-6">
                  <blockquote className="text-sm">{t.text}</blockquote>
                  <figcaption className="mt-4 text-xs font-bold uppercase tracking-widest text-muted">{t.name}</figcaption>
                </figure>
              ))}
            </div>
          </Section>
        )}

        {/* ÁREA DO ALUNO */}
        <section className="bg-olive py-16 text-[#f6f0e0]">
          <div className="wrap grid items-center gap-8 md:grid-cols-2">
            <div>
              <p className="h-display text-sm tracking-[0.25em] text-brand">ÁREA DO ALUNO</p>
              <h2 className="h-display mt-2 text-4xl sm:text-5xl">Seu plano na palma da mão</h2>
              <p className="mt-4 max-w-md text-[#f6f0e0]/85">Consulte o vencimento, copie a chave Pix, veja seu histórico de pagamentos, atualize seus dados e peça troca de plano, tudo pelo celular.</p>
              <Link href="/entrar" className="btn btn-primary mt-6">Entrar na minha área</Link>
            </div>
            <ul className="grid gap-3 text-sm sm:grid-cols-2">
              {["Meu plano e vencimento", "Pix com copia e cola", "Histórico de pagamentos", "Meus dados e saúde", "Privacidade e LGPD", "Pedir troca de plano"].map((x) => (
                <li key={x} className="rounded-lg border border-white/15 bg-black/20 px-4 py-3 font-semibold">✓ {x}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <Section id="faq" eyebrow="Dúvidas" title="Perguntas frequentes">
          <div className="max-w-3xl divide-y divide-line rounded-xl border border-line bg-surface">
            {FAQ.map((f) => (
              <details key={f.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}<span className="text-brand transition group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* CTA FINAL */}
        <section className="border-t border-line bg-surface py-16 text-center">
          <div className="wrap">
            <h2 className="h-display text-5xl sm:text-7xl">Bora <span className="font-stencil text-brand">evoluir?</span></h2>
            <p className="mx-auto mt-4 max-w-md text-muted">Faça sua matrícula online ou fale com a gente agora mesmo.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/cadastro" className="btn btn-primary">Matricule-se</Link>
              <a href={WA()} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">Falar no WhatsApp</a>
            </div>
            <div className="card mx-auto mt-10 max-w-3xl overflow-hidden">
              <iframe src={MAP_EMBED_URL} title={`Mapa: ${SITE.name} — ${SITE.address}`} className="block h-72 w-full border-0 sm:h-96"
                loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
            </div>
            <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-link underline">Abrir no Google Maps</a>
            <div className="mt-2 space-y-0.5 text-center text-xs text-muted sm:text-sm">
              <p>{ADDRESS_LINES[0]}</p>
              <p className="whitespace-nowrap">{ADDRESS_LINES[1]}</p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
