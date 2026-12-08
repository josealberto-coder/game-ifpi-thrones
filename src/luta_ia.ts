import { ARENA, entradaVazia, type EntradaLuta, type Indice, type Luta, type LutadorEmCampo } from "./luta.js";
import type { GeradorAleatorio } from "./models/habilidades.js";

export type Dificuldade = "facil" | "normal" | "dificil";

export const DIFICULDADES: readonly Dificuldade[] = ["facil", "normal", "dificil"];

interface Ajustes {
    /** Quadros que o computador leva para reagir a um golpe do oponente. */
    readonly reacao: number;
    /** Chance de bloquear o que viu vindo. */
    readonly defesa: number;
    /** Chance de atacar em vez de esperar quando está ao alcance. */
    readonly agressividade: number;
    /** Chance de usar a habilidade quando tem energia e uma boa chance. */
    readonly habilidade: number;
    /** Chance de executar a finalização quando vence. */
    readonly finalizar: number;
}

const AJUSTES: Readonly<Record<Dificuldade, Ajustes>> = {
    facil: { reacao: 22, defesa: 0.3, agressividade: 0.45, habilidade: 0.25, finalizar: 0.5 },
    normal: { reacao: 11, defesa: 0.6, agressividade: 0.7, habilidade: 0.45, finalizar: 1 },
    dificil: { reacao: 5, defesa: 0.85, agressividade: 0.9, habilidade: 0.65, finalizar: 1 },
};

interface Passo {
    entrada: EntradaLuta;
    quadros: number;
}

/**
 * Computador que joga o Duelo Mortal. Só enxerga o que o jogador também vê (posição, estado, projéteis)
 * e devolve as mesmas entradas de um teclado, um quadro por vez: `luta.passo([cpu.decidir(luta), ...])`.
 */
export class ControladorCPU {

    private fila: Passo[] = [];
    private ameaca = false;
    private reagirEm = 0;
    private vaiDefender = false;
    private defendeAgachado = false;
    private espera = 0;
    private decidiuFinalizar = false;
    private vaiFinalizar = false;

    constructor(
        readonly indice: Indice,
        readonly dificuldade: Dificuldade = "normal",
        private readonly aleatorio: GeradorAleatorio = Math.random,
    ) {}

    private get ajustes(): Ajustes {
        return AJUSTES[this.dificuldade];
    }

    decidir(luta: Luta): EntradaLuta {
        const eu = luta.lutadores[this.indice];
        const ele = luta.lutadores[this.indice === 0 ? 1 : 0];

        if (luta.fase === "finalizar") {
            return this.finalizar(luta, eu, ele);
        }
        if (luta.fase !== "luta") {
            this.fila = [];
            this.ameaca = false;
            return entradaVazia();
        }
        if (eu.estado === "ferido" || eu.estado === "derrubado" || eu.estado === "levantando") {
            this.fila = [];
            return entradaVazia();
        }

        const defesa = this.reagir(luta, eu, ele);
        if (defesa !== null) {
            this.fila = [];
            return defesa;
        }

        if (this.espera > 0) {
            this.espera--;
            return entradaVazia();
        }
        const passo = this.fila[0];
        if (passo !== undefined) {
            if (--passo.quadros <= 0) {
                this.fila.shift();
            }
            return { ...passo.entrada };
        }

        this.pensar(luta, eu, ele);
        return entradaVazia();
    }

    // ---------------------------------------------------------------------------------------

    /** Bloqueia golpes e projéteis que vê chegando, depois do tempo de reação. */
    private reagir(luta: Luta, eu: LutadorEmCampo, ele: LutadorEmCampo): EntradaLuta | null {
        if (eu.estado === "atacando" || eu.noAr) {
            return null;
        }
        const distancia = Math.abs(ele.x - eu.x);
        const golpe = ele.golpe;
        let zona = "media";
        let perigo = false;

        if (golpe !== null && golpe.projetil === null && ele.estado === "atacando" && ele.faseDoGolpe !== "recuperacao") {
            perigo = distancia <= golpe.alcance + 26;
            zona = golpe.zona;
        }
        for (const p of luta.projeteis) {
            if (p.dono !== this.indice && Math.abs(p.x - eu.x) < 110 && Math.sign(eu.x - p.x) === Math.sign(p.vx)) {
                perigo = true;
            }
        }

        if (!perigo) {
            this.ameaca = false;
            return null;
        }
        if (!this.ameaca) {
            this.ameaca = true;
            this.reagirEm = this.ajustes.reacao + Math.floor(this.aleatorio() * 4);
            this.vaiDefender = this.aleatorio() < this.ajustes.defesa;
            this.defendeAgachado = zona === "baixa";
        }
        if (this.reagirEm-- > 0 || !this.vaiDefender) {
            return null;
        }
        return { ...entradaVazia(), bloqueio: true, baixo: this.defendeAgachado };
    }

    private pensar(luta: Luta, eu: LutadorEmCampo, ele: LutadorEmCampo): void {
        const aj = this.ajustes;
        const distancia = Math.abs(ele.x - eu.x);
        const rumo = ele.x >= eu.x ? "direita" : "esquerda";
        const fuga = rumo === "direita" ? "esquerda" : "direita";
        const golpes = eu.perfil.golpes;
        const alcance = golpes.ataque.alcance > 0 ? golpes.ataque.alcance : golpes.forte.alcance;
        const podeHabilidade = eu.personagem.podeUsarHabilidade();
        // Sem energia para o projétil, o Mago deixa de atirar e parte para cima; o Arqueiro sempre tem a flechada.
        const atirador = golpes.ataque.projetil !== null || (golpes.habilidade.projetil !== null && podeHabilidade);
        const sorte = this.aleatorio();
        const naParede = eu.x < ARENA.margem + 40 || eu.x > ARENA.largura - ARENA.margem - 40;

        if (eu.noAr) {
            if (distancia < 70 && !eu.golpeAereoUsado && sorte < 0.6) {
                this.apertar("ataque");
            }
            return;
        }

        // Oponente no ar e perto: o golpe ascendente derruba.
        if (ele.noAr && distancia < alcance + 40) {
            if (sorte < aj.agressividade) {
                this.apertar("forte", true);
            } else {
                this.segurar({ bloqueio: true }, 10);
            }
            return;
        }

        // Pune quem errou o golpe.
        if (ele.faseDoGolpe === "recuperacao" && distancia <= alcance + 6 && sorte < aj.agressividade + 0.1) {
            this.apertar(sorte < 0.25 && podeHabilidade && golpes.habilidade.projetil === null ? "habilidade" : "ataque");
            return;
        }

        if (atirador) {
            this.pensarComoAtirador(eu, distancia, rumo, fuga, naParede, podeHabilidade, sorte);
            return;
        }

        // Corpo a corpo.
        const alcanceEspecial = golpes.habilidade.alcance + golpes.habilidade.avanco * 0.8;
        if (distancia > alcance + 6) {
            if (podeHabilidade && distancia <= alcanceEspecial && distancia > alcance && sorte < aj.habilidade * 0.5) {
                this.apertar("habilidade");
            } else if (distancia > 90 && distancia < 190 && sorte < 0.1) {
                this.segurar({ cima: true, [rumo]: true }, 1);
                this.espera = 8;
            } else {
                this.segurar({ [rumo]: true }, 6 + Math.floor(this.aleatorio() * 8));
            }
            return;
        }
        if (sorte > aj.agressividade) {
            this.segurar(this.aleatorio() < 0.5 ? { bloqueio: true } : { [fuga]: true }, 8);
            return;
        }
        const escolha = this.aleatorio();
        if (podeHabilidade && escolha < aj.habilidade * 0.35) {
            this.apertar("habilidade");
        } else if (escolha < 0.5) {
            this.apertar("ataque");
        } else if (escolha < 0.72) {
            this.apertar("forte");
        } else if (escolha < 0.88) {
            this.apertar("ataque", true);
        } else {
            this.segurar({ bloqueio: true }, 12);
        }
    }

    private pensarComoAtirador(eu: LutadorEmCampo, distancia: number, rumo: string, fuga: string, naParede: boolean, podeHabilidade: boolean, sorte: number): void {
        const aj = this.ajustes;
        const arqueiro = eu.personagem.classe === "Arqueiro";
        if (distancia > 105) {
            if (podeHabilidade && sorte < aj.habilidade) {
                this.apertar("habilidade");
            } else if (arqueiro && sorte < 0.7) {
                this.apertar("ataque");
            } else if (sorte < 0.85) {
                this.segurar({ [rumo]: true }, 6);
            } else {
                this.espera = 10;
            }
            return;
        }
        // Perto demais: afasta ou golpeia.
        if (distancia > eu.perfil.golpes.forte.alcance + 6 && !naParede && sorte < 0.6) {
            this.segurar({ [fuga]: true }, 10);
            return;
        }
        if (distancia <= eu.perfil.golpes.forte.alcance + 6) {
            if (sorte < aj.agressividade) {
                this.apertar(sorte < 0.5 ? "forte" : "ataque", sorte > 0.8);
            } else {
                this.segurar({ bloqueio: true }, 10);
            }
            return;
        }
        this.segurar({ [rumo]: true }, 5);
    }

    private finalizar(luta: Luta, eu: LutadorEmCampo, ele: LutadorEmCampo): EntradaLuta {
        if (luta.desfecho?.vencedor !== this.indice) {
            return entradaVazia();
        }
        const distancia = Math.abs(ele.x - eu.x);
        const rumo = ele.x >= eu.x ? "direita" : "esquerda";
        if (!this.decidiuFinalizar) {
            // Decide uma vez se vai finalizar (no fácil, às vezes poupa o oponente).
            this.decidiuFinalizar = true;
            this.vaiFinalizar = this.aleatorio() < this.ajustes.finalizar;
            this.fila = [];
            this.espera = this.ajustes.reacao * 3;
        }
        if (!this.vaiFinalizar) {
            return entradaVazia();
        }
        if (this.espera > 0) {
            this.espera--;
            return entradaVazia();
        }
        const passo = this.fila[0];
        if (passo !== undefined) {
            if (--passo.quadros <= 0) {
                this.fila.shift();
            }
            return { ...passo.entrada };
        }
        if (distancia > 110) {
            return { ...entradaVazia(), [rumo]: true };
        }
        const toque = (campos: Partial<EntradaLuta>): void => {
            this.fila.push({ entrada: { ...entradaVazia(), ...campos }, quadros: 1 });
            this.fila.push({ entrada: entradaVazia(), quadros: 5 });
        };
        toque({ [rumo]: true });
        toque({ [rumo]: true });
        toque({ baixo: true });
        toque({ habilidade: true });
        return entradaVazia();
    }

    /** Aperta um botão por um quadro e solta, como um toque de dedo. */
    private apertar(botao: "ataque" | "forte" | "habilidade", agachado = false): void {
        this.fila.push({ entrada: { ...entradaVazia(), [botao]: true, baixo: agachado }, quadros: 1 });
        this.espera = 4 + Math.floor(this.aleatorio() * 6);
    }

    private segurar(campos: Partial<EntradaLuta>, quadros: number): void {
        this.fila.push({ entrada: { ...entradaVazia(), ...campos }, quadros });
    }

}

export interface ResultadoDeSimulacao {
    readonly vencedor: Indice;
    /** Quantos quadros a luta levou. */
    readonly quadros: number;
    /** A luta foi interrompida pelo limite de quadros e o vencedor saiu por decisão. */
    readonly porLimite: boolean;
}

/**
 * Joga uma luta inteira sem interface, com o computador dos dois lados, e devolve quem ganhou.
 * Serve para resolver na hora os confrontos do torneio que o jogador não quer assistir.
 * Se o limite de quadros estourar, vence quem tem mais rodadas e, no empate, mais vida.
 */
export function simularLuta(luta: Luta, dificuldade: Dificuldade = "normal", limiteDeQuadros = 60 * 60 * 10): ResultadoDeSimulacao {
    const cpus: readonly [ControladorCPU, ControladorCPU] = [new ControladorCPU(0, dificuldade), new ControladorCPU(1, dificuldade)];
    let quadros = 0;
    while (!luta.terminou && quadros < limiteDeQuadros) {
        luta.passo([cpus[0].decidir(luta), cpus[1].decidir(luta)]);
        quadros++;
    }

    const vencedor = luta.indiceDoVencedor;
    if (vencedor !== null) {
        return { vencedor, quadros, porLimite: false };
    }
    return { vencedor: porDecisao(luta), quadros, porLimite: true };
}

function porDecisao(luta: Luta): Indice {
    const [a, b] = luta.lutadores;
    if (a.vitorias !== b.vitorias) {
        return a.vitorias > b.vitorias ? 0 : 1;
    }
    return b.vidaRelativa > a.vidaRelativa ? 1 : 0;
}
