
import { DIFICULDADES, type Dificuldade, type Elenco, type Personagem } from "../index.js";
import { el, retratoDe } from "./dom.js";
import type { EstadoUI, ModoId } from "./estado.js";
import { mostrarErro } from "./mensagens.js";
import { aoAbrirTela, irPara } from "./navegacao.js";
import { SessaoDuelo, SessaoEquipes, SessaoLuta, type QuemJoga, type SessaoBatalha } from "./sessoes.js";
import { Campeonato, MOTORES } from "./campeonato.js";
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
        descricao: "Chaves eliminatórias 1x1 até sobrar um campeão. Cada partida é uma luta em tempo real, como no Duelo Mortal.",
        dica: "Marque quem participa, escolha quem joga as partidas e abra o chaveamento.",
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
    const blocoQuem = document.getElementById("bloco-quem");
    const campoQuem = document.getElementById("campo-quem");
    const campoDificuldade = document.getElementById("campo-dificuldade");
    const opcoesTorneio = document.getElementById("opcoes-torneio");
    const opcoesTorneioFim = document.getElementById("opcoes-torneio-fim");
    const campoMotor = document.getElementById("campo-motor");
    const campoSorteio = document.getElementById("campo-sorteio");
    const blocoSeu = document.getElementById("bloco-seu-combatente");
    const campoSeu = document.getElementById("campo-seu-combatente");
    const dicaTorneio = document.getElementById("dica-torneio");
    if (listaModos === null || listaLutadores === null || dica === null || iniciar === null) {
        return;
    }

    if (campoQuem instanceof HTMLSelectElement && campoDificuldade instanceof HTMLSelectElement) {
        campoQuem.replaceChildren(...QUEM_JOGA.map(([valor, rotulo]) => new Option(rotulo, valor)));
        campoDificuldade.replaceChildren(...DIFICULDADES.map((d) => new Option(NOMES_DIFICULDADE[d], d)));
        campoDificuldade.value = estado.dificuldade;
        campoQuem.addEventListener("change", () => {
            estado.quemJoga = QUEM_JOGA.find(([valor]) => valor === campoQuem.value)?.[0] ?? "p1-cpu";
            desenharLutadores();
        });
        campoDificuldade.addEventListener("change", () => {
            estado.dificuldade = DIFICULDADES.find((d) => d === campoDificuldade.value) ?? "normal";
        });
    }
    if (campoMotor instanceof HTMLSelectElement) {
        campoMotor.replaceChildren(...MOTORES.map(([valor, rotulo]) => new Option(rotulo, valor)));
        campoMotor.value = estado.motorDoTorneio;
        campoMotor.addEventListener("change", () => {
            estado.motorDoTorneio = MOTORES.find(([valor]) => valor === campoMotor.value)?.[0] ?? "turnos";
            desenharLutadores();
        });
    }
    if (campoSorteio instanceof HTMLSelectElement) {
        campoSorteio.value = estado.sortearChave ? "sorteio" : "ordem";
        campoSorteio.addEventListener("change", () => {
            estado.sortearChave = campoSorteio.value === "sorteio";
        });
    }
    if (campoSeu instanceof HTMLSelectElement) {
        campoSeu.addEventListener("change", () => {
            estado.seuCombatente = campoSeu.value === "" ? null : campoSeu.value;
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

    /** Mostra as opções do torneio e preenche a lista "seu combatente" com quem está na chave. */
    const desenharOpcoesTorneio = (): void => {
        const torneio = estado.modo === "torneio";
        const arcade = estado.motorDoTorneio === "arcade";
        if (opcoesTorneio !== null) {
            opcoesTorneio.hidden = !torneio;
        }
        if (opcoesTorneioFim !== null) {
            opcoesTorneioFim.hidden = !torneio;
        }
        if (blocoSeu !== null) {
            blocoSeu.hidden = !arcade || estado.quemJoga !== "p1-cpu";
        }
        if (dicaTorneio !== null) {
            dicaTorneio.textContent = !arcade
                ? "Por turnos, você escolhe as ações dos dois lados de cada partida."
                : estado.quemJoga === "p1-p2"
                    ? "Duas pessoas revezam os controles em todas as partidas da chave."
                    : estado.quemJoga === "cpu-cpu"
                        ? "O computador disputa a chave inteira: você assiste ou simula."
                        : "Você controla o seu combatente com o teclado; as outras partidas dá para assistir ou simular.";
        }
        if (campoSeu instanceof HTMLSelectElement) {
            const participantes = membros().filter(({ id }) => estado.lado(id) === "T");
            if (estado.seuCombatente !== null && !participantes.some(({ id }) => id === estado.seuCombatente)) {
                estado.seuCombatente = null;
            }
            if (estado.seuCombatente === null && participantes.length > 0) {
                estado.seuCombatente = participantes[0]!.id;
            }
            campoSeu.replaceChildren(
                new Option("Assistir a tudo", ""),
                ...participantes.map(({ id, personagem }) => new Option(`${personagem.nome} · ${personagem.classe}`, id)),
            );
            campoSeu.value = estado.seuCombatente ?? "";
        }
    };

    const desenharLutadores = (): void => {
        const info = infoDe(estado.modo);
        dica.textContent = info.dica;
        const torneioArcade = estado.modo === "torneio" && estado.motorDoTorneio === "arcade";
        if (opcoesLuta !== null) {
            opcoesLuta.hidden = estado.modo !== "mortal" && !torneioArcade;
        }
        if (blocoQuem !== null) {
            blocoQuem.hidden = estado.modo !== "mortal" && !torneioArcade;
        }
        iniciar.textContent = estado.modo === "torneio" ? "Abrir o chaveamento" : "Entrar na arena";
        desenharOpcoesTorneio();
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

        const ladoA = novo("A");
        const ladoB = novo("B");
        if (estado.modo === "duelo") {
            const [a, b] = [ladoA[0], ladoB[0]];
            if (ladoA.length !== 1 || ladoB.length !== 1 || a === undefined || b === undefined) {
                throw new Error("No duelo, escolha exatamente um Lutador 1 e um Lutador 2.");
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
            desenharOpcoesTorneio();
        }
    });

    /** Monta o torneio com quem está marcado como participante e abre o chaveamento. */
    const montarTorneio = (): void => {
        const participantes = membros().filter(({ id }) => estado.lado(id) === "T").map(({ id }) => id);
        estado.campeonato = new Campeonato(elenco, participantes, {
            motor: estado.motorDoTorneio,
            sortear: estado.sortearChave,
            seuCombatente: estado.motorDoTorneio === "arcade" ? estado.seuCombatente : null,
            quem: estado.quemJoga,
            dificuldade: estado.dificuldade,
        });
        estado.sessao = null;
        estado.luta = null;
        estado.reiniciarPartida = null;
        irPara("torneio");
    };

    iniciar.addEventListener("click", () => {
        try {
            if (estado.modo === "torneio") {
                montarTorneio();
                return;
            }
            if (estado.modo === "mortal") {
                estado.luta = montarLuta();
                estado.sessao = null;
                estado.reiniciarPartida = () => {
                    estado.luta = montarLuta();
                    estado.sessao = null;
                    irPara("arena");
                };
                irPara("arena");
                return;
            }
            const sessao = montarSessao();
            estado.luta = null;
            estado.sessao = sessao;

            if (estado.modo === "duelo") {
                estado.reiniciarPartida = () => {
                    estado.luta = null;
                    estado.sessao = montarSessao();
                    desenharArena(estado.sessao, estado);
                    irPara("arena");
                };
            } else {
                estado.reiniciarPartida = null;
            }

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
