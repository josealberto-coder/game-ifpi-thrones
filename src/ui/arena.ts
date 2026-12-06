import type { Personagem, TipoAcao } from "../index.js";
import { criarCard, el } from "./dom.js";
import type { EstadoUI } from "./estado.js";
import { mostrarErro } from "./mensagens.js";
import { aoAbrirTela } from "./navegacao.js";
import type { SessaoBatalha } from "./sessoes.js";

function obter<T extends HTMLElement>(id: string): T | null {
    return document.getElementById(id) as T | null;
}

/** Redesenha a arena inteira a partir do estado atual da sessão. */
export function desenharArena(sessao: SessaoBatalha | null, estado: EstadoUI): void {
    const vazio = obter("arena-vazio");
    const campo = obter("arena-campo");
    const titulo = obter("arena-titulo");
    const vez = obter("arena-vez");
    const ladoA = obter("lado-a");
    const ladoB = obter("lado-b");
    const log = obter("arena-log");
    const falaJuiz = obter("juiz-fala");
    const fim = obter("arena-fim");
    const textoFim = obter("fim-texto");
    const avancar = obter("btn-avancar");
    const ataque = obter<HTMLButtonElement>("btn-ataque");
    const habilidade = obter<HTMLButtonElement>("btn-habilidade");
    const automatico = obter<HTMLButtonElement>("btn-auto");
    if (!vazio || !campo || !titulo || !vez || !ladoA || !ladoB || !log || !falaJuiz || !fim || !textoFim || !avancar || !ataque || !habilidade || !automatico) {
        return;
    }

    vazio.hidden = sessao !== null;
    campo.hidden = sessao === null;
    if (sessao === null) {
        return;
    }

    const alvos = sessao.alvos();
    if (estado.alvo === null || !alvos.includes(estado.alvo)) {
        estado.alvo = alvos[0] ?? null;
    }
    const vezDe = sessao.vezDe();
    const fase = sessao.fase();

    titulo.textContent = `${sessao.titulo} · ${sessao.subtitulo()}`;
    falaJuiz.textContent = estado.falaJuiz;
    vez.textContent = vezDe === null ? "" : `Vez de ${vezDe.nome} (${vezDe.classe})`;

    const painel = (membros: readonly Personagem[]): HTMLElement[] => membros.map((p) => {
        const card = criarCard(p, true);
        if (p === vezDe) {
            card.classList.add("vez");
        }
        const indice = alvos.indexOf(p);
        if (indice >= 0 && alvos.length > 1) {
            card.classList.add("alvo");
            card.tabIndex = 0;
            card.setAttribute("role", "button");
            card.setAttribute("aria-pressed", String(p === estado.alvo));
            card.dataset["alvo"] = String(indice);
            if (p === estado.alvo) {
                card.classList.add("selecionado");
            }
        }
        return card;
    });
    ladoA.replaceChildren(...painel(sessao.ladoA()));
    ladoB.replaceChildren(...painel(sessao.ladoB()));

    log.replaceChildren(...estado.log.slice(-14).map((linha) => el("li", undefined, linha)));

    const jogando = fase === "jogando" && vezDe !== null;
    ataque.disabled = !jogando;
    habilidade.disabled = !jogando || !vezDe.podeUsarHabilidade();
    automatico.disabled = !jogando;
    ataque.textContent = vezDe === null ? "Ataque" : vezDe.nomeAtaque;
    habilidade.textContent = vezDe === null ? "Habilidade" : `${vezDe.nomeHabilidade} (${vezDe.custoHabilidade} energia)`;

    fim.hidden = fase === "jogando";
    textoFim.textContent = sessao.mensagemFinal();
    avancar.hidden = fase !== "etapa-encerrada";
}

/** Liga os botões da arena às ações da sessão (Batalha, BatalhaEmEquipe ou Torneio). */
export function iniciarArena(estado: EstadoUI): void {
    const executar = (acao: (sessao: SessaoBatalha) => string | null): void => {
        const sessao = estado.sessao;
        if (sessao === null) {
            return;
        }
        try {
            const personagemDaVez = sessao.vezDe();
            const contexto = sessao.subtitulo();
            const linha = acao(sessao);
            if (linha !== null) {
                estado.log.push(linha);

                if (personagemDaVez !== null) {
                    const equipe = sessao.titulo === "Equipes"
                        ? (sessao.ladoA().includes(personagemDaVez) ? "Equipe A" : "Equipe B")
                        : sessao.titulo === "Torneio" ? "Confronto do torneio" : "Duelo";

                    if (sessao.fase() !== "jogando") {
                        estado.falaJuiz = `Fim de combate! ${linha} ${sessao.mensagemFinal()}`;
                    } else {
                        estado.falaJuiz = `${contexto}! ${equipe}: ${personagemDaVez.nome} entrou em ação. ${linha}`;
                    }
                } else {
                    const proximo = sessao.vezDe();
                    estado.falaJuiz = proximo === null
                        ? "O torneio chegou ao fim! Que vença o melhor!"
                        : `Atenção! ${linha} O próximo a entrar na arena é ${proximo.nome}!`;
                }
            }
        } catch (erro) {
            mostrarErro(erro);
        }
        desenharArena(sessao, estado);
    };
    const jogar = (tipo: TipoAcao): void => executar((s) => s.jogar(tipo, estado.alvo).descricao);

    document.getElementById("btn-ataque")?.addEventListener("click", () => jogar("ataque"));
    document.getElementById("btn-habilidade")?.addEventListener("click", () => jogar("habilidade"));
    document.getElementById("btn-auto")?.addEventListener("click", () => executar((s) => s.automatico().descricao));
    document.getElementById("btn-avancar")?.addEventListener("click", () => executar((s) => s.avancar()));

    const escolherAlvo = (evento: Event): void => {
        const card = evento.target instanceof Element ? evento.target.closest<HTMLElement>("[data-alvo]") : null;
        const sessao = estado.sessao;
        const indice = Number(card?.dataset["alvo"]);
        const alvo = sessao?.alvos()[indice];
        if (sessao !== null && alvo !== undefined) {
            estado.alvo = alvo;
            desenharArena(sessao, estado);
        }
    };
    const lados = [document.getElementById("lado-a"), document.getElementById("lado-b")];
    for (const lado of lados) {
        lado?.addEventListener("click", escolherAlvo);
        lado?.addEventListener("keydown", (evento) => {
            if (evento.key === "Enter" || evento.key === " ") {
                evento.preventDefault();
                escolherAlvo(evento);
            }
        });
    }

    aoAbrirTela("arena", () => desenharArena(estado.sessao, estado));
}
