"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@/lib/utils";

// "Como funciona": um celular com uma conversa de verdade da assistente, guiado
// pela rolagem. Ele nasce no topo da página (no espaço #hero-celular), desce
// até esta seção, vai da direita para a esquerda, volta ao centro menor com
// os recursos ao redor e, no fim, a tela dele cresce até virar o fundo da
// seção dos três passos. Tudo avança e volta junto com a rolagem (GSAP +
// ScrollTrigger com scrub); nada roda sozinho com tempo fixo.
//
// Com "reduzir movimento" ligado, as classes motion-reduce mostram a versão
// parada: celular no centro, conversa inteira e recursos em volta.

const CHAT = [
  { id: "m1", from: "cliente", text: "Oi! Vocês atendem no sábado?" },
  { id: "m2", from: "assistente", text: "Atendemos sim, das 8h às 12h. Quer que eu veja um horário?" },
  { id: "m3", from: "cliente", text: "Quero, às 9h" },
  { id: "m4", from: "assistente", text: "Pronto! Sua consulta está marcada para sábado às 9h." },
] as const;

const FEATS = [
  { title: "Responde a qualquer hora", text: "Noite, fim de semana e feriado.", side: "esquerda", pos: "top-[38%] max-[759px]:top-[20%]" },
  { title: "Marca na sua agenda", text: "Oferece os horários livres e confirma.", side: "esquerda", pos: "top-[62%] max-[759px]:top-auto max-[759px]:bottom-[7%]" },
  { title: "Usa as suas respostas", text: "Preços, horários e regras que você cadastrou.", side: "direita", pos: "top-[38%] max-[759px]:top-[20%]" },
  { title: "Chama você", text: "Quando a conversa precisa de uma pessoa.", side: "direita", pos: "top-[62%] max-[759px]:top-auto max-[759px]:bottom-[7%]" },
] as const;

const STEPS = [
  { title: "Conecte o seu WhatsApp", text: "O mesmo número que seus clientes já conhecem, pela conexão oficial da Meta." },
  { title: "Ensine o seu negócio", text: "Preços, horários, convênios e dúvidas frequentes viram respostas." },
  { title: "Deixe a assistente atender", text: "Você acompanha as conversas no painel e assume quando quiser." },
];

const btnPrimary =
  "inline-flex h-12 items-center rounded-md bg-brand-600 px-6 font-bold text-sobre-tinta transition-colors hover:bg-brand-500";
const btnSecondary =
  "inline-flex h-12 items-center rounded-md border border-pauta bg-folha px-6 font-bold text-brand-700 transition-colors hover:border-brand-200";

export function ComoFunciona() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const scope = root.current;
    if (!scope) return;
    gsap.registerPlugin(ScrollTrigger);

    // Uma timeline para telas largas e outra para celular; o GSAP desfaz uma e
    // monta a outra sozinho quando a largura cruza 760px.
    const mm = gsap.matchMedia();
    mm.add(
      {
        d: "(min-width: 760px) and (prefers-reduced-motion: no-preference)",
        m: "(max-width: 759px) and (prefers-reduced-motion: no-preference)",
      },
      (ctx) => {
        const d = Boolean(ctx.conditions?.d);
        const X = d ? 22 : 12;
        const R = d ? 14 : 8;
        const Y0 = d ? 0 : 16;
        const Y1 = d ? 0 : -6;
        const S0 = d ? 1 : 0.7;
        const YC = d ? 5 : 2;

        const pin = scope.querySelector<HTMLElement>(".cf-pin");
        const phone = scope.querySelector<HTMLElement>(".cf-phone");
        const screen = scope.querySelector<HTMLElement>(".cf-screen");
        const spot = document.getElementById("hero-celular");
        if (!pin || !phone || !screen) return;

        // Onde o celular fica no topo da página, em relação ao lugar dele aqui:
        // o espaço reservado no topo contra o centro desta seção antes de ela
        // grudar. Nenhum dos dois tem transform, então a medida é estável.
        const origem = () => {
          if (!spot) return { x: (innerWidth * X) / 100, y: (innerHeight * Y0) / 100, scale: S0 };
          const a = spot.getBoundingClientRect();
          const sec = scope.getBoundingClientRect();
          return {
            x: a.left + a.width / 2 - (sec.left + sec.width / 2),
            y: a.top + a.height / 2 - (sec.top + pin.offsetHeight / 2),
            scale: a.width / phone.offsetWidth,
          };
        };

        // Escala que faz a tela do celular cobrir a área visível
        // (offsetWidth ignora transforms, então mede o tamanho original).
        const zoom = () => Math.max(pin.clientWidth / screen.offsetWidth, pin.clientHeight / screen.offsetHeight) * 1.25;

        // Enquanto o celular está no topo da página ele aparece fora desta
        // seção; depois, a seção volta a cortar o que passar da tela.
        const solta = (on: boolean) => {
          pin.style.overflowX = on ? "clip" : "";
          pin.style.overflowY = on ? "visible" : "";
        };

        // UMA timeline para tudo, com todos os pontos de partida explícitos.
        // Assim nenhuma parte desfaz a outra, em qualquer velocidade ou sentido.
        // Unidade 0 a 1: descida do topo. De 1 a 8: a animação da seção.
        const INTRO = 1;
        const at = (t: number) => INTRO + t;
        const hidden = { opacity: 0, y: 12, scale: 0.96 };
        const shown = { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(1.6)" };
        const centro = { x: 0, y: `${YC}vh`, rotateY: 0, scale: 0.78 };

        gsap.set(".cf-msg:not(.cf-m1)", hidden);
        gsap.set(".cf-side, .cf-feats-title, .cf-feat, .cf-next", { autoAlpha: 0 });

        const tl = gsap.timeline({
          paused: true,
          defaults: { ease: "power2.inOut", immediateRender: false },
          onUpdate: () => solta(tl.time() < INTRO),
        });

        // 0) o celular desce do topo da página e o texto da seção aparece
        tl.fromTo(
          phone,
          { x: () => origem().x, y: () => origem().y, scale: () => origem().scale, rotateY: 0 },
          { x: `${X}vw`, y: `${Y0}vh`, scale: S0, rotateY: -R, duration: INTRO, ease: "power1.inOut", immediateRender: true },
          0,
        )
          .fromTo(".cf-hero > div", { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.3, immediateRender: true }, 0.7)
          // 1) direita -> esquerda, primeiras mensagens
          .fromTo(".cf-hero > div", { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -40, duration: 0.8 }, at(0.3))
          .fromTo(phone, { x: `${X}vw`, y: `${Y0}vh`, rotateY: -R, scale: S0 }, { x: `${-X}vw`, y: `${Y1}vh`, rotateY: R, scale: S0, duration: 1.3 }, at(0.3))
          .fromTo(".cf-m2", hidden, shown, at(1.1))
          .fromTo(".cf-side", { autoAlpha: 0, x: 40, y: 0 }, { autoAlpha: 1, x: 0, duration: 0.8 }, at(0.9))
          // 2) centro e menor, recursos nas laterais, resto da conversa
          .fromTo(".cf-side", { autoAlpha: 1, x: 0, y: 0 }, { autoAlpha: 0, y: -30, duration: 0.6 }, at(2.4))
          .fromTo(phone, { x: `${-X}vw`, y: `${Y1}vh`, rotateY: R, scale: S0 }, { ...centro, duration: 1.2 }, at(2.4))
          .fromTo(".cf-m3", hidden, shown, at(2.8))
          .fromTo(".cf-feats-title", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.1 }, at(3))
          .fromTo(".cf-feat", { autoAlpha: 0, x: (i: number) => (i < 2 ? -24 : 24) }, { autoAlpha: 1, x: 0, duration: 0.5, stagger: 0.15 }, at(3.2))
          .fromTo(".cf-line", { scaleX: 0 }, { scaleX: 1, duration: 0.4, stagger: 0.15 }, at(3.3))
          // "digitando" e a última resposta ocupam o mesmo lugar: nada pula
          .fromTo(".cf-typing", hidden, shown, at(3.3))
          .fromTo(".cf-typing", { opacity: 1 }, { opacity: 0, duration: 0.15 }, at(3.75))
          .fromTo(".cf-m4", hidden, shown, at(3.8))
          // 3) zoom na tela, que vira a seção seguinte
          .fromTo(".cf-feats-title, .cf-feat", { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.5 }, at(4.8))
          .fromTo(phone, centro, { x: 0, y: "8vh", rotateY: 0, scale: zoom, duration: 1.4, ease: "power2.in" }, at(4.8))
          .fromTo(".cf-head, .cf-msgs, .cf-input", { opacity: 1 }, { opacity: 0, duration: 0.5 }, at(4.9))
          .fromTo(screen, { borderRadius: 35 }, { borderRadius: 0, duration: 1 }, at(5))
          .fromTo(".cf-frame, .cf-notch", { opacity: 1 }, { opacity: 0, duration: 0.6 }, at(5.4))
          .fromTo(".cf-next", { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.6 }, at(5.7))
          .to({}, { duration: 0.8 }); // pausa final

        // Um controle só liga a rolagem à timeline: do topo da página até
        // esta seção grudar vale a descida; dali até o fim, a animação.
        let gruda = 0;
        let suave: gsap.core.Tween | null = null;
        const alvo = (self: ScrollTrigger) => {
          const y = self.scroll();
          const t =
            y <= gruda
              ? (y / Math.max(gruda, 1)) * INTRO
              : INTRO + ((y - gruda) / Math.max(self.end - gruda, 1)) * (tl.duration() - INTRO);
          return gsap.utils.clamp(0, tl.duration(), t);
        };
        const segue = (self: ScrollTrigger) => {
          const t = alvo(self);
          // Pulo grande (link do menu, recarregar no meio): vai direto, sem "timelapse".
          if (Math.abs(t - tl.time()) > 1.5) {
            suave?.kill();
            tl.time(t);
            return;
          }
          suave = gsap.to(tl, { time: t, duration: 0.6, ease: "power3.out", overwrite: true });
        };

        ScrollTrigger.create({
          start: 0,
          endTrigger: scope,
          end: "bottom bottom",
          onUpdate: segue,
          onRefresh: (self) => {
            gruda = scope.getBoundingClientRect().top + window.scrollY - 64; // cabeçalho fixo de 64px
            // Medidas mudaram (largura, fontes): recalcula origem e zoom no ponto atual.
            suave?.kill();
            const t = alvo(self);
            tl.invalidate().time(0).time(t);
            solta(t < INTRO);
          },
        });
      },
      scope,
    );

    // Links da página (menu, botões) que atravessam esta seção pulam direto,
    // sem a rolagem suave passar pela animação inteira em alta velocidade.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const hash = a.getAttribute("href") ?? "";
      const target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (!target) return;
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      const to = target.getBoundingClientRect().top + window.scrollY - margin;
      const from = window.scrollY;
      const top = scope.offsetTop;
      const bottom = top + scope.offsetHeight;
      const cruza = Math.min(from, to) < bottom && Math.max(from, to) > top + window.innerHeight;
      if (!cruza) return;
      e.preventDefault();
      window.scrollTo({ top: to, behavior: "instant" });
      history.pushState(null, "", hash);
    };
    document.addEventListener("click", onClick);

    // Fontes mudam a altura da página: recalcula as posições depois que chegam.
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("load", refresh);
      mm.revert();
    };
  }, []);

  return (
    <>
      <section
        ref={root}
        id="como-funciona"
        aria-labelledby="como-funciona-titulo"
        className="relative h-[600vh] scroll-mt-16 border-t border-pauta bg-folha [--pw:min(clamp(220px,22vw,300px),32vh)] motion-reduce:h-auto max-[759px]:h-[500vh] max-[759px]:[--pw:min(52vw,240px,32vh)]"
      >
        <div className="cf-pin sticky top-16 h-[calc(100svh-4rem)] overflow-hidden motion-reduce:relative motion-reduce:top-0 motion-reduce:h-[max(640px,calc(100svh-4rem))]">
          {/* Abertura, à esquerda */}
          <div className="cf-hero pointer-events-none absolute inset-0 z-[2] flex items-center [&>div]:motion-safe:invisible [&>div]:motion-safe:opacity-0 px-[max(24px,7vw)] motion-reduce:hidden max-[759px]:items-start max-[759px]:px-4 max-[759px]:pt-5">
            <div className="pointer-events-auto max-w-[min(500px,40vw)] max-[759px]:max-w-none max-[759px]:rounded-[18px] max-[759px]:bg-folha/90 max-[759px]:p-4">
              <h2
                id="como-funciona-titulo"
                className="text-balance text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.025em] lg:text-[2.75rem] max-[759px]:text-[1.75rem]"
              >
                Das 7h às 22h, ninguém fica sem resposta.
              </h2>
              <p className="mt-4 max-w-[42ch] text-pretty text-lg leading-relaxed text-grafite-2 max-[759px]:mt-2 max-[759px]:text-base">
                Seu cliente manda mensagem quando pode. A assistente responde na hora, com os preços, horários e regras do
                seu negócio.
              </p>
              <a href="#montar" className={cn(btnPrimary, "mt-6 max-[759px]:mt-3 max-[759px]:h-11")}>
                Montar minha assistente
              </a>
            </div>
          </div>

          {/* Texto à direita, enquanto o celular está à esquerda */}
          <div className="cf-side pointer-events-none invisible absolute inset-0 z-[2] flex items-center justify-end px-[max(24px,7vw)] opacity-0 motion-reduce:hidden max-[759px]:items-end max-[759px]:px-4 max-[759px]:pb-14">
            <div className="pointer-events-auto max-w-[400px] max-[759px]:max-w-none max-[759px]:rounded-[18px] max-[759px]:bg-folha/90 max-[759px]:p-4">
              <p className="text-pretty text-[clamp(1.25rem,2.1vw,1.7rem)] font-bold leading-snug">
                A assistente entende a pergunta, consulta a sua agenda e responde do jeito que a sua equipe responderia.
              </p>
              <a href="#preco" className={cn(btnSecondary, "mt-5 max-[759px]:mt-3 max-[759px]:h-11")}>
                Consultar o valor
              </a>
            </div>
          </div>

          {/* Recursos em volta do celular */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center px-6 pt-12 text-center max-[759px]:pt-5">
            <h3 className="cf-feats-title invisible text-balance text-[clamp(1.5rem,3vw,2.25rem)] font-extrabold tracking-[-0.02em] opacity-0 motion-reduce:visible motion-reduce:opacity-100">
              Tudo o que a assistente faz por você
            </h3>
            <p className="cf-feats-title invisible mt-2 max-w-[52ch] text-grafite-2 opacity-0 motion-reduce:visible motion-reduce:opacity-100 max-[759px]:hidden">
              Enquanto ela atende, você cuida de quem está na sua frente.
            </p>
            {FEATS.map((f) => (
              <div
                key={f.title}
                className={cn(
                  "cf-feat pointer-events-auto invisible absolute w-[220px] rounded-[10px] border border-pauta bg-folha px-4 py-3.5 text-left opacity-0 motion-reduce:visible motion-reduce:opacity-100 max-[759px]:w-[44vw] max-[759px]:px-3 max-[759px]:py-2.5",
                  f.side === "esquerda" ? "left-[8vw] max-[759px]:left-3" : "right-[8vw] max-[759px]:right-3",
                  f.pos,
                )}
              >
                <p className="font-bold leading-snug max-[759px]:text-[0.875rem]">{f.title}</p>
                <p className="mt-0.5 text-[0.875rem] leading-snug text-grafite-2 max-[759px]:hidden">{f.text}</p>
                <i
                  aria-hidden
                  className={cn(
                    "cf-line absolute top-1/2 h-px w-[max(0px,calc(42vw-232px-var(--pw)*0.39))] bg-brand-600/60 max-[759px]:hidden",
                    "after:absolute after:-top-[3px] after:size-[7px] after:rounded-full after:bg-brand-600 after:content-['']",
                    f.side === "esquerda" ? "left-full origin-left after:-right-[3px]" : "right-full origin-right after:-left-[3px]",
                  )}
                />
              </div>
            ))}
          </div>

          {/* Celular */}
          <div className="pointer-events-none absolute inset-0 grid place-items-center [perspective:1200px]">
            <div
              aria-hidden
              className="cf-phone relative aspect-[9/19.5] w-[var(--pw)] will-change-transform [transform-style:preserve-3d] motion-safe:[transform:translateX(22vw)_rotateY(-14deg)] motion-reduce:[transform:translateY(5vh)_scale(0.78)] max-[759px]:motion-safe:[transform:translate(12vw,16vh)_rotateY(-8deg)_scale(0.7)]"
            >
              <div className="cf-frame absolute inset-0 rounded-[46px] bg-[#0d111b] shadow-[0_40px_80px_-24px_rgb(16_22_42/0.45),inset_0_0_0_2px_#2a3142]" />
              <div className="cf-notch absolute left-1/2 top-5 z-[3] h-6 w-[30%] -translate-x-1/2 rounded-full bg-[#05070c]" />
              <div className="cf-screen absolute inset-[11px] flex flex-col overflow-hidden rounded-[35px] bg-chat-fundo">
                <div className="cf-head flex items-center gap-2.5 bg-[#075e54] px-3.5 pb-3 pt-12 text-white">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/20 text-[0.8125rem] font-bold">BV</span>
                  <div className="leading-tight">
                    <p className="text-[0.875rem] font-bold max-[759px]:text-[0.75rem]">Clínica Bem Viver</p>
                    <p className="text-[0.6875rem] opacity-80">online</p>
                  </div>
                </div>
                <div className="cf-msgs flex min-h-0 flex-1 flex-col justify-start gap-2 overflow-hidden p-3 max-[759px]:gap-1.5 max-[759px]:p-2">
                  {CHAT.slice(0, 3).map((m) => (
                    <Bubble key={m.id} id={m.id} from={m.from} text={m.text} />
                  ))}
                  {/* "digitando" e a última resposta no mesmo lugar */}
                  <div className="grid">
                  <div className="cf-msg cf-typing col-start-1 row-start-1 flex gap-1 self-start justify-self-start rounded-lg bg-chat-entrada px-3.5 py-3 opacity-0 shadow-sm motion-reduce:hidden">
                    {[0, 150, 300].map((delay) => (
                      <span key={delay} className="size-[7px] animate-pulse rounded-full bg-grafite-2" style={{ animationDelay: `${delay}ms` }} />
                    ))}
                  </div>
                  <Bubble id={CHAT[3].id} from={CHAT[3].from} text={CHAT[3].text} className="col-start-1 row-start-1 justify-self-start" />
                  </div>
                </div>
                <div className="cf-input mx-2.5 mb-3.5 flex items-center gap-2 rounded-full bg-chat-entrada py-1.5 pl-3.5 pr-1.5 text-[0.75rem] text-grafite-2">
                  <span className="flex-1">Digite uma mensagem…</span>
                  <span className="grid size-7 place-items-center rounded-full bg-[#075e54] text-[0.75rem] text-white">➤</span>
                </div>
              </div>
            </div>
          </div>

          {/* Título da próxima seção, sobre a tela que cresceu */}
          <div className="cf-next pointer-events-none invisible absolute inset-0 z-[2] flex flex-col items-center justify-center px-6 text-center opacity-0 motion-reduce:hidden">
            <h2 id="passos-titulo" className="max-w-[22ch] text-balance text-[clamp(2rem,4.4vw,3.25rem)] font-extrabold leading-[1.08] tracking-[-0.025em]">
              Do primeiro “oi” até o horário marcado.
            </h2>
            <p className="mt-4 max-w-[46ch] text-lg text-grafite-2">Veja como a assistente entra no seu atendimento em três passos.</p>
          </div>
        </div>
      </section>

      {/* Mesma cor da tela do celular: o zoom "entra" aqui sem corte. */}
      <section aria-labelledby="passos-titulo" className="bg-chat-fundo pb-24 pt-6 motion-reduce:pt-20">
        {/* Sem animação, o título que surge no zoom aparece aqui. */}
        <h2 aria-hidden className="mx-auto mb-10 hidden max-w-6xl px-5 text-[2rem] font-extrabold leading-tight tracking-[-0.02em] motion-reduce:block sm:px-8">
          Do primeiro “oi” até o horário marcado.
        </h2>
        <ol className="mx-auto grid max-w-6xl gap-5 px-5 sm:px-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-[10px] bg-folha p-7">
              <span className="grid size-10 place-items-center rounded-md bg-brand-600 text-lg font-extrabold text-sobre-tinta">{i + 1}</span>
              <h3 className="mt-5 text-xl font-extrabold leading-tight">{s.title}</h3>
              <p className="mt-2 text-grafite-2">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function Bubble({ id, from, text, className }: { id: string; from: "cliente" | "assistente"; text: string; className?: string }) {
  return (
    <p
      className={cn(
        `cf-msg cf-${id} max-w-[80%] rounded-lg px-3 py-2 text-[0.8125rem] leading-snug max-[759px]:max-w-[88%] max-[759px]:px-2.5 max-[759px]:py-1.5 max-[759px]:text-[0.6875rem] text-grafite shadow-sm motion-reduce:opacity-100`,
        id !== "m1" && "opacity-0",
        className,
        from === "cliente" ? "self-end rounded-br-sm bg-chat-saida" : "self-start rounded-bl-sm bg-chat-entrada",
      )}
    >
      {text}
    </p>
  );
}
