
import type { Personagem, TipoAcao } from "../index.js";
import { criarCard } from "./dom.js";
import { iniciarDueloArcade } from "./duelo-arcade.js";
import type { EstadoUI } from "./estado.js";
import { mostrarErro } from "./mensagens.js";
import { aoAbrirTela, irPara } from "./navegacao.js";
import type { SessaoBatalha } from "./sessoes.js";

let sessaoArcadeAtual: SessaoBatalha | null = null;
let pararArcade: (() => void) | null = null;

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
    const palco = obter("duelo-palco");
    const falaJuiz = obter("juiz-fala");
    const juiz = campo?.querySelector<HTMLElement>(".juiz");
    const grade = campo?.querySelector<HTMLElement>(".arena-grade");
    const acoes = campo?.querySelector<HTMLElement>(".acoes");
    const indicadorVez = obter("arena-vez");
    const fim = obter("arena-fim");
    const textoFim = obter("fim-texto");
    const avancar = obter("btn-avancar");
    const voltarAoTorneio = obter("btn-arena-torneio");
    const novaBatalha = obter("btn-arena-nova");
    const reiniciar = obter("btn-arena-reiniciar");
    const selecionarPersonagens = obter("btn-arena-equipe");
    const menuPrincipal = obter("btn-arena-inicio");
    const ataque = obter<HTMLButtonElement>("btn-ataque");
    const habilidade = obter<HTMLButtonElement>("btn-habilidade");
    const automatico = obter<HTMLButtonElement>("btn-auto");

    if (!vazio || !campo || !titulo || !vez || !ladoA || !ladoB || !falaJuiz || !fim || !textoFim || !avancar || !ataque || !habilidade || !automatico) {
        return;
    }

    // O aviso de arena vazia só vale quando não há batalha por turnos nem luta em tempo real.
    vazio.hidden = sessao !== null || estado.luta !== null;
    campo.hidden = sessao === null;

    if (sessao === null) {
        pararArcade?.();
        pararArcade = null;
        sessaoArcadeAtual = null;
        return;
    }

    const duelo = sessao.titulo === "Duelo";

    if (!duelo && sessaoArcadeAtual !== null) {
        pararArcade?.();
        pararArcade = null;
        sessaoArcadeAtual = null;
    }

    campo.classList.toggle("duelo-mode", duelo);

    const alvos = sessao.alvos();
    if (estado.alvo === null || !alvos.includes(estado.alvo)) {
        estado.alvo = alvos[0] ?? null;
    }

    const vezDe = sessao.vezDe();
    const fase = sessao.fase();

    titulo.textContent = duelo ? `KOMBAT · ${sessao.subtitulo()}` : `${sessao.titulo} · ${sessao.subtitulo()}`;
    falaJuiz.textContent = estado.falaJuiz;

    if (juiz) juiz.hidden = duelo;
    if (grade) grade.hidden = duelo;
    if (acoes) acoes.hidden = duelo;
    if (indicadorVez) indicadorVez.hidden = duelo;

    vez.textContent = vezDe === null
        ? (duelo ? "FIM DE COMBATE" : "")
        : duelo
            ? `▶ VEZ DE ${vezDe.nome.toUpperCase()} ◀`
            : `Vez de ${vezDe.nome} (${vezDe.classe})`;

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

    if (palco) {
        palco.hidden = !duelo;

        if (duelo && sessaoArcadeAtual !== sessao) {
            pararArcade?.();

            const [a, b] = [sessao.ladoA()[0], sessao.ladoB()[0]];
            if (a && b) {
                pararArcade = iniciarDueloArcade(palco, a, b);
            }

            sessaoArcadeAtual = sessao;
        }
    }

    const jogando = fase === "jogando" && vezDe !== null;

    ataque.disabled = !jogando;
    habilidade.disabled = !jogando || !vezDe.podeUsarHabilidade();
    automatico.disabled = !jogando;

    automatico.textContent = duelo ? "LUTA AUTOMÁTICA" : "Turno automático";
    ataque.textContent = vezDe === null ? "ATAQUE" : duelo ? `⚔ ${vezDe.nomeAtaque}` : vezDe.nomeAtaque;
    habilidade.textContent = vezDe === null
        ? "HABILIDADE"
        : duelo
            ? `✦ ${vezDe.nomeHabilidade} · ${vezDe.custoHabilidade} EN`
            : `${vezDe.nomeHabilidade} (${vezDe.custoHabilidade} energia)`;

    fim.hidden = fase === "jogando";
    textoFim.textContent = sessao.mensagemFinal();
    avancar.hidden = fase !== "etapa-encerrada";

    // Numa partida de torneio, a saída é a chave.
    const noTorneio = sessao.contexto !== undefined;
    const dueloEncerrado = duelo && fase === "encerrado" && !noTorneio;

    if (voltarAoTorneio !== null) {
        voltarAoTorneio.hidden = !noTorneio;
    }

    // Mantém a opção antiga para Equipes.
    if (novaBatalha !== null) {
        novaBatalha.hidden = noTorneio || duelo;
    }

    // As três opções novas aparecem somente no encerramento do Duelo tradicional.
    if (reiniciar !== null) {
        reiniciar.hidden = !dueloEncerrado;
    }

    if (selecionarPersonagens !== null) {
        selecionarPersonagens.hidden = !dueloEncerrado;
    }

    if (menuPrincipal !== null) {
        menuPrincipal.hidden = !dueloEncerrado;
    }
}

/** Liga os botões da arena às ações da sessão (Batalha, BatalhaEmEquipe ou Torneio). */
export function iniciarArena(estado: EstadoUI): void {
    const executar = (acao: (sessao: SessaoBatalha) => string | null, tipo?: TipoAcao): void => {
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
                        : sessao.titulo === "Torneio"
                            ? "Confronto do torneio"
                            : "Duelo";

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

            // A partida de torneio avisa a chave quem ganhou assim que termina.
            if (sessao.fase() === "encerrado") {
                sessao.aoEncerrar?.();
            }
        } catch (erro) {
            mostrarErro(erro);
        }

        desenharArena(sessao, estado);
    };

    const jogar = (tipo: TipoAcao): void => {
        executar((s) => s.jogar(tipo, estado.alvo).descricao, tipo);
    };

    document.getElementById("btn-ataque")?.addEventListener("click", () => jogar("ataque"));
    document.getElementById("btn-habilidade")?.addEventListener("click", () => jogar("habilidade"));
    document.getElementById("btn-auto")?.addEventListener("click", () => executar((s) => s.automatico().descricao));
    document.getElementById("btn-avancar")?.addEventListener("click", () => executar((s) => s.avancar()));

    document.getElementById("btn-arena-reiniciar")?.addEventListener("click", () => {
        estado.reiniciarPartida?.();
    });

    document.getElementById("btn-arena-equipe")?.addEventListener("click", () => {
        desenharArena(null, estado);
        estado.sessao = null;
        estado.luta = null;
        estado.reiniciarPartida = null;
        irPara("equipe");
    });

    document.getElementById("btn-arena-inicio")?.addEventListener("click", () => {
        desenharArena(null, estado);
        estado.sessao = null;
        estado.luta = null;
        estado.reiniciarPartida = null;
        irPara("inicio");
    });

    const escolherAlvo = (evento: Event): void => {
        const card = evento.target instanceof Element
            ? evento.target.closest<HTMLElement>("[data-alvo]")
            : null;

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
