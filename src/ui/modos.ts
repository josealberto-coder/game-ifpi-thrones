import { SelecaoDueloInvalidaError } from "../erros.js";
import { DIFICULDADES, type Dificuldade, type Elenco, type Personagem } from "../index.js";
import { el, retratoDe } from "./dom.js";
import type { EstadoUI, ModoId } from "./estado.js";
import { mostrarErro } from "./mensagens.js";
import { aoAbrirTela, irPara } from "./navegacao.js";
import { SessaoDuelo, SessaoEquipes, SessaoLuta, SessaoTorneio, type QuemJoga, type SessaoBatalha } from "./sessoes.js";
import { desenharArena } from "./arena.js";

interface InfoModo {
    readonly id: ModoId;
    readonly nome: string;
    readonly descricao: string;
    readonly dica: string;
    /** [valor, rótulo] das opções de cada combatente neste modo. */
    readonly opcoes: readonly (readonly [string, string])[];
}

const MODOS: readonly InfoModo[] = [
    {
        id: "torneio",
        nome: "Torneio",
        descricao: "Chaves eliminatórias 1x1 até sobrar um campeão. Com número ímpar, o último folga.",
        dica: "Marque quem participa. Os duelos seguem a ordem da lista (1º x 2º, 3º x 4º...).",
        opcoes: [["", "Fora"], ["T", "Participa"]],
    },
    {
        id: "equipes",
        nome: "Equipes",
        descricao: "Duas equipes se enfrentam. A cada rodada todos agem, do mais rápido ao mais lento.",
        dica: "Monte a Equipe A e a Equipe B com quantos combatentes quiser.",
        opcoes: [["", "Fora"], ["A", "Equipe A"], ["B", "Equipe B"]],
    },
    {
        id: "duelo",
        nome: "Duelo",
        descricao: "Dois combatentes lutam turno a turno. O mais rápido começa.",
        dica: "Escolha exatamente um Lutador 1 e um Lutador 2.",
        opcoes: [["", "Fora"], ["A", "Lutador 1"], ["B", "Lutador 2"]],
    },
    {
        id: "mortal",
        nome: "Duelo Mortal",
        descricao: "Luta em tempo real, estilo Mortal Kombat: melhor de 3 rodadas, pulo, bloqueio, habilidades com energia e finalização.",
        dica: "Escolha exatamente um Lutador 1 (à esquerda) e um Lutador 2 (à direita). Cada classe luta do seu jeito.",
        opcoes: [["", "Fora"], ["A", "Lutador 1"], ["B", "Lutador 2"]],
    },
];

const QUEM_JOGA: readonly (readonly [QuemJoga, string])[] = [
    ["p1-cpu", "Você contra o computador"],
    ["p1-p2", "Jogador 1 contra Jogador 2"],
    ["cpu-cpu", "Computador contra computador"],
];

const NOMES_DIFICULDADE: Readonly<Record<Dificuldade, string>> = { facil: "Fácil", normal: "Normal", dificil: "Difícil" };

function infoDe(id: ModoId): InfoModo {
    return MODOS.find((m) => m.id === id) ?? MODOS[0]!;
}

function ladoPadrao(modo: ModoId, indice: number): string {
    if (modo === "torneio") {
        return "T";
    }
    if (modo === "equipes") {
        return indice % 2 === 0 ? "A" : "B";
    }
    return indice === 0 ? "A" : indice === 1 ? "B" : "";
}

/** Tela "Modo de batalha": escolhe o modo e quem luta de cada lado. */
export function iniciarModos(elenco: Elenco, estado: EstadoUI): void {
    const listaModos = document.getElementById("lista-modos");
    const listaLutadores = document.getElementById("lista-lutadores");
    const dica = document.getElementById("dica-modo");
    const iniciar = document.getElementById("btn-iniciar-batalha");
    const opcoesLuta = document.getElementById("opcoes-luta");
    const campoQuem = document.getElementById("campo-quem");
    const campoDificuldade = document.getElementById("campo-dificuldade");
    if (listaModos === null || listaLutadores === null || dica === null || iniciar === null) {
        return;
    }
    if (campoQuem instanceof HTMLSelectElement && campoDificuldade instanceof HTMLSelectElement) {
        campoQuem.replaceChildren(...QUEM_JOGA.map(([valor, rotulo]) => new Option(rotulo, valor)));
        campoDificuldade.replaceChildren(...DIFICULDADES.map((d) => new Option(NOMES_DIFICULDADE[d], d)));
        campoDificuldade.value = estado.dificuldade;
        campoQuem.addEventListener("change", () => {
            estado.quemJoga = QUEM_JOGA.find(([valor]) => valor === campoQuem.value)?.[0] ?? "p1-cpu";
        });
        campoDificuldade.addEventListener("change", () => {
            estado.dificuldade = DIFICULDADES.find((d) => d === campoDificuldade.value) ?? "normal";
        });
    }

    const membros = (): { id: string; personagem: Personagem }[] =>
        elenco.todos.filter((c) => estado.estaNaEquipe(c.id));

    /** Mantém o lado já escolhido se ainda vale neste modo; senão usa o padrão. */
    const ajustarLados = (reiniciar: boolean): void => {
        const info = infoDe(estado.modo);
        membros().forEach(({ id }, indice) => {
            const atual = estado.lado(id);
            const vale = atual !== undefined && info.opcoes.some(([valor]) => valor === atual);
            if (reiniciar || !vale) {
                estado.definirLado(id, ladoPadrao(estado.modo, indice));
            }
        });
    };

    const desenharModos = (): void => {
        listaModos.replaceChildren(...MODOS.map((modo) => {
            const botao = el("button", modo.id === estado.modo ? "box modo sel" : "box modo");
            botao.type = "button";
            botao.dataset["modo"] = modo.id;
            botao.setAttribute("aria-pressed", String(modo.id === estado.modo));
            botao.append(el("b", undefined, modo.nome), el("span", "sub", modo.descricao));
            return botao;
        }));
    };

    const desenharLutadores = (): void => {
        const info = infoDe(estado.modo);
        dica.textContent = info.dica;
        if (opcoesLuta !== null) {
            opcoesLuta.hidden = estado.modo !== "mortal";
        }
        const itens = membros();
        if (itens.length === 0) {
            listaLutadores.replaceChildren(el("p", "sub", "Nenhum combatente na equipe. Escolha quem luta na tela Equipe."));
            return;
        }
        listaLutadores.replaceChildren(...itens.map(({ id, personagem }) => {
            const linha = el("div", "linha");
            const retrato = el("img", "mini");
            retrato.src = retratoDe(personagem.classe);
            retrato.alt = "";
            const nome = el("span", "nome");
            nome.append(el("b", undefined, personagem.nome), " ", el("span", "sub", `· ${personagem.classe}`));
            const escolha = el("select");
            escolha.dataset["id"] = id;
            escolha.setAttribute("aria-label", `Lado de ${personagem.nome}`);
            escolha.replaceChildren(...info.opcoes.map(([valor, rotulo]) => new Option(rotulo, valor)));
            escolha.value = estado.lado(id) ?? "";
            linha.append(retrato, nome, escolha);
            return linha;
        }));
    };

    /** O Duelo Mortal troca de personagem a cada rodada, então recebe quem cria as cópias novas. */
    const montarLuta = (): SessaoLuta => {
        const lados = membros().filter((m) => estado.lado(m.id) === "A" || estado.lado(m.id) === "B");
        const a = lados.filter((m) => estado.lado(m.id) === "A");
        const b = lados.filter((m) => estado.lado(m.id) === "B");
        const [ida, idb] = [a[0]?.id, b[0]?.id];
        if (a.length !== 1 || b.length !== 1 || ida === undefined || idb === undefined) {
            throw new Error("No Duelo Mortal, escolha exatamente um Lutador 1 e um Lutador 2.");
        }
        return new SessaoLuta(() => elenco.renovar(ida), () => elenco.renovar(idb), estado.quemJoga, estado.dificuldade);
    };

    const montarSessao = (): SessaoBatalha => {
        const lados = membros().map(({ id }) => ({ id, lado: estado.lado(id) ?? "" })).filter((m) => m.lado !== "");
        // Começa cada batalha com cópias novas: Jogador não recupera energia sozinho.
        const novo = (lado: string): Personagem[] => lados.filter((m) => m.lado === lado).map((m) => elenco.renovar(m.id));

        if (estado.modo === "torneio") {
            return new SessaoTorneio(novo("T"));
        }
        const ladoA = novo("A");
        const ladoB = novo("B");
        if (estado.modo === "duelo") {
            const [a, b] = [ladoA[0], ladoB[0]];
            if (ladoA.length !== 1 || ladoB.length !== 1 || a === undefined || b === undefined) {
                throw new SelecaoDueloInvalidaError();
            }
            return new SessaoDuelo(a, b);
        }
        return new SessaoEquipes({ nome: "Equipe A", membros: ladoA }, { nome: "Equipe B", membros: ladoB });
    };

    listaModos.addEventListener("click", (evento) => {
        const botao = evento.target instanceof Element ? evento.target.closest<HTMLButtonElement>("button[data-modo]") : null;
        const id = botao?.dataset["modo"];
        const modo = MODOS.find((m) => m.id === id);
        if (modo !== undefined) {
            estado.modo = modo.id;
            ajustarLados(true);
            desenharModos();
            desenharLutadores();
        }
    });

    listaLutadores.addEventListener("change", (evento) => {
        const campo = evento.target;
        if (campo instanceof HTMLSelectElement && campo.dataset["id"] !== undefined) {
            estado.definirLado(campo.dataset["id"], campo.value);
        }
    });

    iniciar.addEventListener("click", () => {
        try {
            if (estado.modo === "mortal") {
                estado.luta = montarLuta();
                estado.sessao = null;
                irPara("arena");
                return;
            }
            const sessao = montarSessao();
            estado.luta = null;
            estado.sessao = sessao;
            desenharArena(sessao, estado);
            irPara("arena");
        } catch (erro) {
            mostrarErro(erro);
        }
    });

    aoAbrirTela("modos", () => {
        ajustarLados(false);
        desenharModos();
        desenharLutadores();
    });
    ajustarLados(true);
    desenharModos();
    desenharLutadores();
}
