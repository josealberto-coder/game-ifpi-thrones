import type { Personagem } from "./models/habilidades.js";
import { Vampiro } from "./models/personagens/Vampiro.js";
import { AlvoSubstituto, aplicarDanoLiquido } from "./luta_alvo.js";
import {
    fatorDeTempo,
    perfilDe,
    velocidadeDeAndar,
    type Golpe,
    type IdGolpe,
    type PerfilDeLuta,
    type TipoProjetil,
    type ZonaDoGolpe,
} from "./luta_golpes.js";

/**
 * Duelo Mortal: luta em tempo real, no estilo dos jogos de luta clássicos.
 *
 * A mecânica não conhece a interface: a cada quadro (60 por segundo) quem chama diz o que cada lutador
 * está apertando (`passo`) e depois lê o estado (`lutadores`, `projeteis`, `eventos`...) para desenhar.
 * O jogador humano vem do teclado e o computador de `ControladorCPU` (luta_ia.ts); para a mecânica é igual.
 *
 * Regras:
 *  - cada luta tem rodadas (2 vitórias para vencer) e cada rodada dura `tempoDaRodada` segundos;
 *  - vida e energia voltam ao máximo no começo de cada rodada (por isso a luta recebe quem cria os personagens);
 *  - o dano de cada golpe é calculado pelo próprio personagem (`atacar` e `usarHabilidade`), então as
 *    características de cada classe valem aqui também; a velocidade do personagem acelera golpes e passos.
 */

export type Indice = 0 | 1;

function outro(i: Indice): Indice {
    return i === 0 ? 1 : 0;
}

/** O que um lutador está apertando neste quadro. As direções são as da tela (esquerda e direita). */
export interface EntradaLuta {
    esquerda: boolean;
    direita: boolean;
    cima: boolean;
    baixo: boolean;
    ataque: boolean;
    forte: boolean;
    habilidade: boolean;
    bloqueio: boolean;
}

export function entradaVazia(): EntradaLuta {
    return { esquerda: false, direita: false, cima: false, baixo: false, ataque: false, forte: false, habilidade: false, bloqueio: false };
}

/** Medidas da arena, em pixels do desenho (a interface desenha em 480 x 270). */
export const ARENA = {
    largura: 480,
    margem: 22,
    alturaEmPe: 76,
    alturaAgachado: 46,
    larguraDoCorpo: 28,
} as const;

const FISICA = { gravidade: 0.55, pulo: 9.2 } as const;
/** Fração do dano que passa quando o golpe é bloqueado. */
const DANO_BLOQUEADO = 0.2;
/** Faixa de altura (acima dos pés de quem golpeia) que cada zona alcança. */
const FAIXAS: Readonly<Record<ZonaDoGolpe, readonly [number, number]>> = {
    alta: [48, 80],
    media: [20, 64],
    baixa: [0, 16],
};
const DURACAO = { levantar: 18, caido: 34, apresentacao: 145, desfecho: 110, desfechoTempo: 80, fimDeRodada: 150, finalizacao: 420, fatalidade: 230 } as const;
const ALCANCE_FINALIZACAO = 150;
/** Quando dois projéteis se encontram, o de menor força some. */
const FORCA_DO_PROJETIL: Readonly<Record<TipoProjetil, number>> = { flecha: 1, fogo: 2, flechaPrecisa: 2 };
const PEDIDO_VALIDO_POR = 8;

/** Sequência para acabar com o oponente: duas vezes em direção a ele, para baixo e a habilidade. */
export const SEQUENCIA_DE_FINALIZACAO = ["frente", "frente", "baixo", "habilidade"] as const;
const CLASSES_COM_CRITICO: readonly string[] = ["Arqueiro", "Assassino"];

export type EstadoDoLutador =
    | "parado" | "andando" | "agachado" | "pulando" | "atacando" | "bloqueando"
    | "ferido" | "derrubado" | "levantando" | "nocauteado" | "de-joelhos" | "vitoria" | "finalizando";

export type FaseDaLuta = "apresentacao" | "luta" | "desfecho" | "finalizar" | "fatalidade" | "fim-de-rodada" | "fim";

type Botao = "ataque" | "forte" | "habilidade";

interface PedidoDeGolpe {
    botao: Botao;
    baixo: boolean;
    validade: number;
}

/** Um lutador na arena: o personagem (que é trocado a cada rodada) mais posição e estado. Só leitura para a interface. */
export class LutadorEmCampo {

    readonly indice: Indice;
    personagem: Personagem;
    perfil: PerfilDeLuta;
    /** Posição horizontal do centro do corpo. */
    x = 0;
    /** Altura dos pés acima do chão. */
    y = 0;
    vx = 0;
    vy = 0;
    /** Velocidade do empurrão de um golpe, que vai diminuindo. */
    empurro = 0;
    direcao: 1 | -1 = 1;
    estado: EstadoDoLutador = "parado";
    /** Quadros no estado atual. */
    quadros = 0;
    golpe: Golpe | null = null;
    /** Duração do golpe em andamento, já ajustada pela velocidade do personagem. */
    inicio = 0;
    ativo = 0;
    recuperacao = 0;
    acertou = false;
    energiaPaga = false;
    golpeAereoUsado = false;
    atordoamento = 0;
    agachado = false;
    /** Distância andada, para a interface animar os passos. */
    caminhada = 0;
    vitorias = 0;
    /** Dano sofrido na rodada (para a Vitória Perfeita). */
    danoSofrido = 0;
    sedeDeSangue = false;
    pedido: PedidoDeGolpe | null = null;

    constructor(indice: Indice, personagem: Personagem) {
        this.indice = indice;
        this.personagem = personagem;
        this.perfil = perfilDe(personagem.classe);
    }

    get noAr(): boolean {
        return this.y > 0;
    }

    get alturaDoCorpo(): number {
        return this.agachado ? ARENA.alturaAgachado : ARENA.alturaEmPe;
    }

    /** Em que parte do golpe está, ou null se não está golpeando. */
    get faseDoGolpe(): "inicio" | "ativo" | "recuperacao" | null {
        if (this.estado !== "atacando" || this.golpe === null) {
            return null;
        }
        if (this.quadros <= this.inicio) {
            return "inicio";
        }
        return this.quadros <= this.inicio + this.ativo ? "ativo" : "recuperacao";
    }

    /** Quadros totais do golpe em andamento. */
    get duracaoDoGolpe(): number {
        return this.inicio + this.ativo + this.recuperacao;
    }

    /** Vida de 0 a 1. */
    get vidaRelativa(): number {
        return this.personagem.vidaMaxima > 0 ? this.personagem.vida / this.personagem.vidaMaxima : 0;
    }

    reiniciar(personagem: Personagem, x: number, direcao: 1 | -1): void {
        this.personagem = personagem;
        this.perfil = perfilDe(personagem.classe);
        this.x = x;
        this.y = 0;
        this.vx = 0;
        this.vy = 0;
        this.empurro = 0;
        this.direcao = direcao;
        this.estado = "parado";
        this.quadros = 0;
        this.golpe = null;
        this.inicio = 0;
        this.ativo = 0;
        this.recuperacao = 0;
        this.acertou = false;
        this.energiaPaga = false;
        this.golpeAereoUsado = false;
        this.atordoamento = 0;
        this.agachado = false;
        this.caminhada = 0;
        this.danoSofrido = 0;
        this.sedeDeSangue = false;
        this.pedido = null;
    }

}

export interface Projetil {
    readonly dono: Indice;
    readonly tipo: TipoProjetil;
    readonly golpe: Golpe;
    x: number;
    y: number;
    vx: number;
    /** Dano já descontada a defesa, calculado pelo personagem na hora do disparo. */
    readonly liquido: number;
    readonly critico: boolean;
    readonly largura: number;
    readonly altura: number;
    idade: number;
}

export interface ComboAtual {
    readonly autor: Indice;
    golpes: number;
    dano: number;
    ativo: boolean;
    /** Quadros desde que o combo terminou. */
    idade: number;
}

export interface Desfecho {
    /** Quem venceu a rodada, ou null no empate. */
    readonly vencedor: Indice | null;
    readonly motivo: "ko" | "tempo" | "duplo";
    /** Se esta vitória decide a luta e, portanto, abre a chance de finalizar o oponente. */
    readonly decisivo: boolean;
    readonly perfeita: boolean;
}

export interface ResultadoDeRodada {
    readonly rodada: number;
    readonly vencedor: Indice | null;
    readonly motivo: Desfecho["motivo"];
    readonly finalizacao: boolean;
}

export interface Fatalidade {
    readonly autor: Indice;
    readonly nome: string;
    readonly classe: string;
}

export type EventoLuta =
    | { tipo: "anuncio"; texto: string; estilo: "normal" | "forte" | "sangue" }
    | { tipo: "golpe-iniciado"; autor: Indice; golpe: IdGolpe }
    | { tipo: "golpe"; autor: Indice; alvo: Indice; x: number; y: number; dano: number; golpe: IdGolpe; critico: boolean; bloqueado: boolean; derrubou: boolean }
    | { tipo: "projetil"; autor: Indice; projetil: TipoProjetil; critico: boolean }
    | { tipo: "choque"; x: number; y: number }
    | { tipo: "pulo"; autor: Indice }
    | { tipo: "pouso"; autor: Indice; x: number }
    | { tipo: "queda"; autor: Indice; x: number }
    | { tipo: "sem-energia"; autor: Indice }
    | { tipo: "sede-de-sangue"; autor: Indice }
    | { tipo: "ko"; alvo: Indice | "ambos" }
    | { tipo: "fim-de-rodada"; vencedor: Indice | null; perfeita: boolean }
    | { tipo: "longe" }
    | { tipo: "fatalidade"; autor: Indice; nome: string }
    | { tipo: "fim"; vencedor: Indice };

export interface OpcoesDeLuta {
    /** Duração de cada rodada, em segundos (padrão 60). */
    readonly tempoDaRodada?: number;
    /** Vitórias de rodada para vencer a luta (padrão 2). */
    readonly rodadasParaVencer?: number;
}

const ESTADOS_VULNERAVEIS: readonly EstadoDoLutador[] = ["parado", "andando", "agachado", "pulando", "atacando", "bloqueando", "ferido"];

/**
 * A luta inteira. A interface chama `passo` 60 vezes por segundo e desenha o que ler daqui.
 *
 * `criarA` e `criarB` devolvem o personagem de cada lado; são chamadas no começo de toda rodada
 * para que a vida e a energia voltem ao máximo (Jogador não recupera energia sozinho).
 */
export class Luta {

    readonly lutadores: readonly [LutadorEmCampo, LutadorEmCampo];
    private readonly _criar: readonly [() => Personagem, () => Personagem];
    private readonly _tempoDaRodada: number;
    private readonly _rodadasParaVencer: number;
    private _fase: FaseDaLuta = "apresentacao";
    private _quadroDaFase = 0;
    private _rodada = 0;
    private _quadrosRestantes = 0;
    private _pausaDeImpacto = 0;
    private _projeteis: Projetil[] = [];
    private _eventos: EventoLuta[] = [];
    private _anteriores: [EntradaLuta, EntradaLuta] = [entradaVazia(), entradaVazia()];
    private _combo: ComboAtual | null = null;
    private _desfecho: Desfecho | null = null;
    private _fatalidade: Fatalidade | null = null;
    private readonly _historico: ResultadoDeRodada[] = [];
    private _sequencia: { token: string; quadro: number }[] = [];
    private _vencedorFinal: Indice | null = null;

    constructor(criarA: () => Personagem, criarB: () => Personagem, opcoes: OpcoesDeLuta = {}) {
        const a = criarA();
        const b = criarB();
        this.validar(a, b);
        this._criar = [criarA, criarB];
        this._tempoDaRodada = opcoes.tempoDaRodada ?? 60;
        this._rodadasParaVencer = opcoes.rodadasParaVencer ?? 2;
        if (this._tempoDaRodada < 1) {
            throw new Error("A rodada precisa durar pelo menos 1 segundo.");
        }
        if (this._rodadasParaVencer < 1) {
            throw new Error("Para vencer a luta é preciso ganhar pelo menos 1 rodada.");
        }
        this.lutadores = [new LutadorEmCampo(0, a), new LutadorEmCampo(1, b)];
        this.prepararRodada(a, b);
    }

    get fase(): FaseDaLuta {
        return this._fase;
    }

    /** Quadros desde que a fase atual começou. */
    get quadroDaFase(): number {
        return this._quadroDaFase;
    }

    get rodada(): number {
        return this._rodada;
    }

    get rodadasParaVencer(): number {
        return this._rodadasParaVencer;
    }

    get tempoRestante(): number {
        return Math.max(0, Math.ceil(this._quadrosRestantes / 60));
    }

    get vitorias(): readonly [number, number] {
        return [this.lutadores[0].vitorias, this.lutadores[1].vitorias];
    }

    get historico(): readonly ResultadoDeRodada[] {
        return this._historico;
    }

    get projeteis(): readonly Projetil[] {
        return this._projeteis;
    }

    /** O que aconteceu no último `passo`: golpes, sons, anúncios... A interface usa para efeitos. */
    get eventos(): readonly EventoLuta[] {
        return this._eventos;
    }

    get combo(): ComboAtual | null {
        return this._combo;
    }

    /** Como terminou a rodada, depois do último golpe ou do fim do tempo. */
    get desfecho(): Desfecho | null {
        return this._desfecho;
    }

    get fatalidade(): Fatalidade | null {
        return this._fatalidade;
    }

    /** Quadros de congelamento por causa de um golpe forte (a interface pode tremer a tela). */
    get pausaDeImpacto(): number {
        return this._pausaDeImpacto;
    }

    get terminou(): boolean {
        return this._fase === "fim";
    }

    /** O vencedor da luta, ou null enquanto ela não acabou. */
    get vencedor(): Personagem | null {
        return this._vencedorFinal === null ? null : this.lutadores[this._vencedorFinal].personagem;
    }

    get indiceDoVencedor(): Indice | null {
        return this._vencedorFinal;
    }

    /** Quadros de uma finalização perdida: depois disso a rodada acaba normalmente. */
    get quadrosParaFinalizar(): number {
        return Math.max(0, DURACAO.finalizacao - (this._fase === "finalizar" ? this._quadroDaFase : 0));
    }

    /**
     * Avança um quadro (1/60 de segundo). Os eventos do quadro ficam em `eventos`.
     * Durante o congelamento de um golpe forte o quadro não avança, mas o que foi apertado não se perde.
     */
    passo(entradas: readonly [EntradaLuta, EntradaLuta]): void {
        this._eventos = [];
        if (this._pausaDeImpacto > 0) {
            this._pausaDeImpacto--;
            return;
        }

        switch (this._fase) {
            case "apresentacao": this.passoApresentacao(); break;
            case "luta": this.passoLuta(entradas); break;
            case "desfecho": this.passoDesfecho(); break;
            case "finalizar": this.passoFinalizar(entradas); break;
            case "fatalidade": this.passoFatalidade(); break;
            case "fim-de-rodada": this.passoFimDeRodada(); break;
            case "fim":
                this._quadroDaFase++;
                this.passoPassivo();
                break;
        }
        this._anteriores = [{ ...entradas[0] }, { ...entradas[1] }];
    }

    // ---------------------------------------------------------------------------------------
    // Fases
    // ---------------------------------------------------------------------------------------

    private validar(a: Personagem, b: Personagem): void {
        if (a === b) {
            throw new Error("Um personagem não pode lutar contra si mesmo.");
        }
        if (!a.estaVivo() || !b.estaVivo()) {
            throw new Error("Os dois personagens precisam estar vivos para lutar.");
        }
    }

    private prepararRodada(a: Personagem, b: Personagem): void {
        this._rodada++;
        this._quadrosRestantes = this._tempoDaRodada * 60;
        this.lutadores[0].reiniciar(a, 150, 1);
        this.lutadores[1].reiniciar(b, ARENA.largura - 150, -1);
        this._projeteis = [];
        this._combo = null;
        this._desfecho = null;
        this._fatalidade = null;
        this._sequencia = [];
        this._fase = "apresentacao";
        this._quadroDaFase = 0;
    }

    private textoDaRodada(): string {
        const falta = this._rodadasParaVencer - 1;
        const [v0, v1] = this.vitorias;
        return v0 === falta && v1 === falta ? "RODADA FINAL" : `RODADA ${this._rodada}`;
    }

    private passoApresentacao(): void {
        const q = ++this._quadroDaFase;
        if (q === 1) {
            this.anunciar(this.textoDaRodada());
        }
        if (q === 85) {
            this.anunciar("LUTEM!", "forte");
        }
        for (const l of this.lutadores) {
            l.quadros++;
        }
        if (q >= DURACAO.apresentacao) {
            this._fase = "luta";
            this._quadroDaFase = 0;
        }
    }

    private passoLuta(entradas: readonly [EntradaLuta, EntradaLuta]): void {
        const [a, b] = this.lutadores;
        this._quadroDaFase++;
        this._quadrosRestantes--;

        this.atualizar(a, b, entradas[0], this._anteriores[0]);
        this.atualizar(b, a, entradas[1], this._anteriores[1]);
        this.separar();
        // Os golpes dos dois são conferidos juntos, para uma troca de golpes no mesmo quadro valer para os dois.
        this.resolverGolpes();
        this.atualizarProjeteis();
        this.vigiarSedeDeSangue();
        this.atualizarCombo();
        this.verificarDesfecho();
    }

    private passoDesfecho(): void {
        const q = ++this._quadroDaFase;
        const d = this._desfecho!;
        this.passoPassivo();
        const limite = d.motivo === "tempo" ? DURACAO.desfechoTempo : DURACAO.desfecho;
        if (q < limite) {
            return;
        }
        if (d.decisivo && d.motivo === "ko") {
            this._fase = "finalizar";
            this._quadroDaFase = 0;
            this._sequencia = [];
            this.anunciar("ACABE COM ELE!", "sangue");
        } else {
            this.entrarFimDeRodada(false);
        }
    }

    private passoFinalizar(entradas: readonly [EntradaLuta, EntradaLuta]): void {
        const q = ++this._quadroDaFase;
        const d = this._desfecho!;
        const vencedor = this.lutadores[d.vencedor!];
        const perdedor = this.lutadores[outro(d.vencedor!)];
        const e = entradas[vencedor.indice];

        perdedor.quadros++;
        vencedor.quadros++;
        vencedor.direcao = perdedor.x >= vencedor.x ? 1 : -1;
        const andar = (e.direita ? 1 : 0) - (e.esquerda ? 1 : 0);
        vencedor.vx = andar * velocidadeDeAndar(vencedor.personagem.velocidade);
        vencedor.estado = andar !== 0 ? "andando" : "parado";
        vencedor.caminhada += Math.abs(vencedor.vx);
        this.fisica(vencedor);
        this.separar();

        this.registrarSequencia(vencedor, e, this._anteriores[vencedor.indice], q);
        if (this.sequenciaCompleta()) {
            if (Math.abs(perdedor.x - vencedor.x) <= ALCANCE_FINALIZACAO) {
                this.iniciarFatalidade(vencedor, perdedor);
                return;
            }
            this._sequencia = [];
            this.emitir({ tipo: "longe" });
        }
        if (q >= DURACAO.finalizacao) {
            this.entrarFimDeRodada(false);
        }
    }

    private passoFatalidade(): void {
        const q = ++this._quadroDaFase;
        this.passoPassivo();
        if (q >= DURACAO.fatalidade) {
            this.entrarFimDeRodada(true);
        }
    }

    private passoFimDeRodada(): void {
        const q = ++this._quadroDaFase;
        this.passoPassivo();
        if (q < DURACAO.fimDeRodada) {
            return;
        }
        if (this._vencedorFinal !== null) {
            this._fase = "fim";
            this._quadroDaFase = 0;
            this.emitir({ tipo: "fim", vencedor: this._vencedorFinal });
            return;
        }
        const a = this._criar[0]();
        const b = this._criar[1]();
        this.validar(a, b);
        this.prepararRodada(a, b);
    }

    /** Física e relógio de quem não está sendo controlado (apresentação, desfecho, fim). */
    private passoPassivo(): void {
        for (const l of this.lutadores) {
            l.quadros++;
            this.fisica(l);
        }
    }

    private verificarDesfecho(): void {
        const [a, b] = this.lutadores;
        const mortoA = !a.personagem.estaVivo();
        const mortoB = !b.personagem.estaVivo();
        if (mortoA || mortoB) {
            this.nocautear(mortoA, mortoB);
        } else if (this._quadrosRestantes <= 0) {
            this.esgotarTempo();
        }
    }

    private nocautear(mortoA: boolean, mortoB: boolean): void {
        let desfecho: Desfecho;
        if (mortoA && mortoB) {
            desfecho = { vencedor: null, motivo: "duplo", decisivo: false, perfeita: false };
        } else {
            const v: Indice = mortoA ? 1 : 0;
            const pontos = this.lutadores[v].vitorias + 1;
            const decisivo = pontos >= this._rodadasParaVencer && pontos > this.lutadores[outro(v)].vitorias;
            desfecho = { vencedor: v, motivo: "ko", decisivo, perfeita: this.lutadores[v].danoSofrido === 0 };
        }
        this._desfecho = desfecho;
        this._projeteis = [];
        this._combo = null;

        for (const l of this.lutadores) {
            const morto = !l.personagem.estaVivo();
            l.golpe = null;
            l.pedido = null;
            l.atordoamento = 0;
            l.agachado = false;
            l.vx = 0;
            l.empurro = 0;
            if (!morto) {
                l.estado = l.y > 0 ? "pulando" : "parado";
            } else if (desfecho.decisivo) {
                // Quem perde a luta fica de joelhos, esperando a finalização.
                l.estado = "de-joelhos";
                l.y = 0;
                l.vy = 0;
            } else {
                const longe: 1 | -1 = l.x >= this.lutadores[outro(l.indice)].x ? 1 : -1;
                l.estado = "nocauteado";
                l.y = Math.max(l.y, 0.01);
                l.vy = 6;
                l.vx = longe * 2.4;
                l.quadros = 0;
            }
        }

        this._fase = "desfecho";
        this._quadroDaFase = 0;
        this.emitir({ tipo: "ko", alvo: mortoA && mortoB ? "ambos" : mortoA ? 0 : 1 });
        this.anunciar("K.O.", "forte");
    }

    private esgotarTempo(): void {
        const [a, b] = this.lutadores;
        const va = a.vidaRelativa;
        const vb = b.vidaRelativa;
        const vencedor: Indice | null = va === vb ? null : va > vb ? 0 : 1;
        this._desfecho = {
            vencedor,
            motivo: "tempo",
            decisivo: false,
            perfeita: vencedor !== null && this.lutadores[vencedor].danoSofrido === 0,
        };
        this._projeteis = [];
        this._combo = null;
        for (const l of this.lutadores) {
            l.golpe = null;
            l.pedido = null;
            l.atordoamento = 0;
            l.agachado = false;
            l.vx = 0;
            l.empurro = 0;
            l.estado = l.y > 0 ? "pulando" : "parado";
        }
        this._fase = "desfecho";
        this._quadroDaFase = 0;
        this.anunciar("TEMPO ESGOTADO", "forte");
    }

    private iniciarFatalidade(vencedor: LutadorEmCampo, perdedor: LutadorEmCampo): void {
        this._fase = "fatalidade";
        this._quadroDaFase = 0;
        vencedor.estado = "finalizando";
        vencedor.vx = 0;
        // O vencedor se posiciona perto do oponente para a cena.
        vencedor.x = Math.min(ARENA.largura - ARENA.margem, Math.max(ARENA.margem, perdedor.x - vencedor.direcao * 84));
        this._fatalidade = { autor: vencedor.indice, nome: vencedor.perfil.finalizacao, classe: vencedor.personagem.classe };
        this.emitir({ tipo: "fatalidade", autor: vencedor.indice, nome: vencedor.perfil.finalizacao });
        this.anunciar("FATALIDADE", "sangue");
    }

    private entrarFimDeRodada(finalizacao: boolean): void {
        const d = this._desfecho!;
        this._historico.push({ rodada: this._rodada, vencedor: d.vencedor, motivo: d.motivo, finalizacao });
        if (d.vencedor === null) {
            this.lutadores[0].vitorias++;
            this.lutadores[1].vitorias++;
        } else {
            this.lutadores[d.vencedor].vitorias++;
        }

        // A luta só acaba quando alguém tem as vitórias necessárias e está na frente (empate pede mais uma rodada).
        const [v0, v1] = this.vitorias;
        const decidida = (v0 >= this._rodadasParaVencer || v1 >= this._rodadasParaVencer) && v0 !== v1;
        this._vencedorFinal = decidida ? (v0 > v1 ? 0 : 1) : null;

        for (const l of this.lutadores) {
            l.golpe = null;
            if (l.indice === d.vencedor && l.estado !== "finalizando") {
                l.estado = "vitoria";
                l.quadros = 0;
            }
        }
        this._fase = "fim-de-rodada";
        this._quadroDaFase = 0;
        this.emitir({ tipo: "fim-de-rodada", vencedor: d.vencedor, perfeita: d.perfeita });
        if (d.vencedor === null) {
            this.anunciar("EMPATE");
        } else if (d.perfeita) {
            this.anunciar("VITÓRIA PERFEITA", "forte");
        }
    }

    // ---------------------------------------------------------------------------------------
    // Controle de cada lutador
    // ---------------------------------------------------------------------------------------

    private atualizar(f: LutadorEmCampo, o: LutadorEmCampo, e: EntradaLuta, ant: EntradaLuta): void {
        f.quadros++;
        if (f.pedido !== null && --f.pedido.validade <= 0) {
            f.pedido = null;
        }
        this.registrarPedido(f, e, ant);

        switch (f.estado) {
            case "parado":
            case "andando":
            case "agachado":
            case "bloqueando":
                this.controlarNoChao(f, o, e);
                break;
            case "pulando":
                this.controlarNoAr(f, o);
                break;
            case "atacando":
                this.avancarGolpe(f, o);
                break;
            case "ferido":
                if (--f.atordoamento <= 0) {
                    f.estado = "parado";
                }
                break;
            case "derrubado":
                if (f.y === 0 && f.quadros >= DURACAO.caido) {
                    f.estado = "levantando";
                    f.quadros = 0;
                }
                break;
            case "levantando":
                if (f.quadros >= DURACAO.levantar) {
                    f.estado = "parado";
                }
                break;
            default:
                break;
        }
        this.fisica(f);
    }

    /** Guarda o último golpe apertado por alguns quadros, para não perder o comando por um instante de atraso. */
    private registrarPedido(f: LutadorEmCampo, e: EntradaLuta, ant: EntradaLuta): void {
        let botao: Botao | null = null;
        if (e.habilidade && !ant.habilidade) {
            botao = "habilidade";
        } else if (e.forte && !ant.forte) {
            botao = "forte";
        } else if (e.ataque && !ant.ataque) {
            botao = "ataque";
        }
        if (botao !== null) {
            f.pedido = { botao, baixo: e.baixo, validade: PEDIDO_VALIDO_POR };
        }
    }

    private controlarNoChao(f: LutadorEmCampo, o: LutadorEmCampo, e: EntradaLuta): void {
        if (o.x !== f.x) {
            f.direcao = o.x > f.x ? 1 : -1;
        }

        if (f.pedido !== null && !e.bloqueio) {
            const pedido = f.pedido;
            f.pedido = null;
            if (this.tentarGolpe(f, pedido.botao, pedido.baixo)) {
                return;
            }
        }

        if (e.bloqueio) {
            f.estado = "bloqueando";
            f.agachado = e.baixo;
            f.vx = 0;
            return;
        }

        if (e.cima && !e.baixo) {
            this.iniciarPulo(f, e);
            return;
        }

        f.agachado = e.baixo;
        if (e.baixo) {
            f.estado = "agachado";
            f.vx = 0;
            return;
        }

        const andar = (e.direita ? 1 : 0) - (e.esquerda ? 1 : 0);
        f.vx = andar * velocidadeDeAndar(f.personagem.velocidade);
        f.estado = andar !== 0 ? "andando" : "parado";
        f.caminhada += Math.abs(f.vx);
    }

    private controlarNoAr(f: LutadorEmCampo, o: LutadorEmCampo): void {
        const pedido = f.pedido;
        if (pedido !== null && pedido.botao !== "habilidade" && !f.golpeAereoUsado) {
            f.pedido = null;
            f.golpeAereoUsado = true;
            this.iniciarGolpe(f, f.perfil.golpes.aereo);
        }
        void o;
    }

    private iniciarPulo(f: LutadorEmCampo, e: EntradaLuta): void {
        const andar = (e.direita ? 1 : 0) - (e.esquerda ? 1 : 0);
        f.estado = "pulando";
        f.quadros = 0;
        f.agachado = false;
        f.vy = FISICA.pulo;
        f.vx = andar * velocidadeDeAndar(f.personagem.velocidade);
        f.golpeAereoUsado = false;
        this.emitir({ tipo: "pulo", autor: f.indice });
    }

    /** Começa o golpe pedido, se der: sem energia, ou com um projétil seu ainda na tela, o pedido é ignorado. */
    private tentarGolpe(f: LutadorEmCampo, botao: Botao, baixo: boolean): boolean {
        let id: IdGolpe;
        if (botao === "habilidade") {
            if (!f.personagem.podeUsarHabilidade()) {
                this.emitir({ tipo: "sem-energia", autor: f.indice });
                return false;
            }
            id = "habilidade";
        } else if (botao === "ataque") {
            id = baixo ? "baixo" : "ataque";
        } else {
            id = baixo ? "ascendente" : "forte";
        }

        const golpe = f.perfil.golpes[id];
        if (golpe.projetil !== null && this._projeteis.some((p) => p.dono === f.indice)) {
            return false;
        }
        this.iniciarGolpe(f, golpe);
        return true;
    }

    private iniciarGolpe(f: LutadorEmCampo, golpe: Golpe): void {
        const k = fatorDeTempo(f.personagem.velocidade);
        f.golpe = golpe;
        f.estado = "atacando";
        f.quadros = 0;
        f.inicio = Math.max(2, Math.round(golpe.inicio * k));
        f.ativo = golpe.ativo;
        f.recuperacao = golpe.recuperacao === 0 ? 0 : Math.max(4, Math.round(golpe.recuperacao * k));
        f.acertou = false;
        f.energiaPaga = false;
        f.agachado = golpe.id === "baixo" || golpe.id === "ascendente";
        if (golpe.id !== "aereo") {
            f.vx = 0;
        }
        this.emitir({ tipo: "golpe-iniciado", autor: f.indice, golpe: golpe.id });
    }

    private avancarGolpe(f: LutadorEmCampo, o: LutadorEmCampo): void {
        const g = f.golpe;
        if (g === null) {
            f.estado = f.noAr ? "pulando" : "parado";
            return;
        }
        const fimDoAtivo = f.inicio + f.ativo;

        if (g.avanco !== 0 && f.quadros <= fimDoAtivo && !f.noAr) {
            const passo = (f.direcao * g.avanco) / fimDoAtivo;
            // Não atravessa o oponente: para encostado nele.
            const folga = Math.abs(o.x - f.x) - (ARENA.larguraDoCorpo - 4);
            if (o.y > 40 || Math.sign(o.x - f.x) !== f.direcao || folga > Math.abs(passo)) {
                f.x += passo;
            } else if (folga > 0) {
                f.x += f.direcao * folga;
            }
        }

        if (g.projetil !== null && f.quadros === f.inicio + 1) {
            this.lancar(f, o, g);
        }
        // A habilidade corpo a corpo que não acertou ninguém gasta a energia depois de terminar de acertar.
        if (g.id === "habilidade" && g.projetil === null && !f.energiaPaga && f.quadros === fimDoAtivo + 1) {
            f.energiaPaga = true;
            f.personagem.usarHabilidade(new AlvoSubstituto(null, () => 0));
        }

        if (g.id === "aereo") {
            if (f.quadros > fimDoAtivo && f.noAr) {
                f.golpe = null;
                f.estado = "pulando";
            }
            return;
        }
        if (f.quadros >= f.duracaoDoGolpe) {
            f.golpe = null;
            f.estado = "parado";
            f.agachado = false;
        }
    }

    private fisica(f: LutadorEmCampo): void {
        if (f.y > 0 || f.vy > 0) {
            f.vy -= FISICA.gravidade;
            f.y += f.vy;
            if (f.y <= 0) {
                f.y = 0;
                f.vy = 0;
                this.aoPousar(f);
            }
        }
        f.x += f.vx + f.empurro;
        f.empurro = Math.abs(f.empurro) < 0.05 ? 0 : f.empurro * 0.82;
        f.x = Math.min(ARENA.largura - ARENA.margem, Math.max(ARENA.margem, f.x));
    }

    private aoPousar(f: LutadorEmCampo): void {
        switch (f.estado) {
            case "pulando":
                f.estado = "parado";
                f.vx = 0;
                this.emitir({ tipo: "pouso", autor: f.indice, x: f.x });
                break;
            case "atacando":
                if (f.golpe?.id === "aereo") {
                    f.golpe = null;
                    f.estado = "parado";
                    f.vx = 0;
                    this.emitir({ tipo: "pouso", autor: f.indice, x: f.x });
                }
                break;
            case "derrubado":
                f.quadros = 0;
                f.vx = 0;
                f.empurro = 0;
                this.emitir({ tipo: "queda", autor: f.indice, x: f.x });
                break;
            case "nocauteado":
                f.vx = 0;
                f.empurro = 0;
                this.emitir({ tipo: "queda", autor: f.indice, x: f.x });
                break;
            default:
                break;
        }
    }

    /** Os corpos não se atravessam no chão; quem está bem alto (pulando por cima) passa. */
    private separar(): void {
        const [a, b] = this.lutadores;
        const deitado = (l: LutadorEmCampo): boolean => l.estado === "derrubado" || l.estado === "nocauteado";
        if (a.y > 40 || b.y > 40 || deitado(a) || deitado(b)) {
            return;
        }
        const minimo = ARENA.larguraDoCorpo - 2;
        const distancia = Math.abs(b.x - a.x);
        if (distancia >= minimo) {
            return;
        }
        const sentido = b.x >= a.x ? 1 : a.direcao;
        const metade = (minimo - distancia) / 2;
        const limite = (x: number): number => Math.min(ARENA.largura - ARENA.margem, Math.max(ARENA.margem, x));
        a.x = limite(a.x - sentido * metade);
        b.x = limite(b.x + sentido * metade);
        // Se um estava na parede, o outro recua o que faltou.
        const resto = minimo - Math.abs(b.x - a.x);
        if (resto > 0) {
            if (a.x <= ARENA.margem) {
                b.x = limite(b.x + resto);
            } else if (b.x >= ARENA.largura - ARENA.margem) {
                a.x = limite(a.x - resto);
            }
        }
    }

    // ---------------------------------------------------------------------------------------
    // Golpes
    // ---------------------------------------------------------------------------------------

    private resolverGolpes(): void {
        const [a, b] = this.lutadores;
        const golpeA = this.golpeAcertando(a, b);
        const golpeB = this.golpeAcertando(b, a);
        if (golpeA !== null) {
            this.acertarDeperto(a, b, golpeA);
        }
        if (golpeB !== null) {
            this.acertarDeperto(b, a, golpeB);
        }
    }

    private golpeAcertando(f: LutadorEmCampo, o: LutadorEmCampo): Golpe | null {
        const g = f.golpe;
        if (g === null || g.projetil !== null || f.acertou || f.faseDoGolpe !== "ativo") {
            return null;
        }
        if (!this.vulneravel(o) || !this.alcanca(f, g, o)) {
            return null;
        }
        return g;
    }

    private vulneravel(o: LutadorEmCampo): boolean {
        return ESTADOS_VULNERAVEIS.includes(o.estado);
    }

    private alcanca(f: LutadorEmCampo, g: Golpe, o: LutadorEmCampo): boolean {
        const ponta = f.x + f.direcao * g.alcance;
        const esquerda = Math.min(f.x, ponta);
        const direita = Math.max(f.x, ponta);
        const meio = ARENA.larguraDoCorpo / 2;
        if (o.x + meio < esquerda || o.x - meio > direita) {
            return false;
        }
        const [baixo, alto] = FAIXAS[g.zona];
        return f.y + alto >= o.y && f.y + baixo <= o.y + o.alturaDoCorpo;
    }

    /** Defender só vale de frente para o golpe, de pé (alto e médio) ou agachado (médio e baixo). */
    private bloqueia(o: LutadorEmCampo, zona: ZonaDoGolpe, origemX: number): boolean {
        if (o.estado !== "bloqueando") {
            return false;
        }
        const lado: 1 | -1 = origemX >= o.x ? 1 : -1;
        if (o.direcao !== lado) {
            return false;
        }
        return o.agachado ? zona !== "alta" : zona !== "baixa";
    }

    private ehCritico(atacante: Personagem, bruto: number): boolean {
        return CLASSES_COM_CRITICO.includes(atacante.classe) && bruto >= atacante.ataque * 1.95;
    }

    /** Aplica no alvo de verdade o dano calculado pelo personagem (já sem a defesa). */
    private descontar(o: LutadorEmCampo, liquido: number, g: Golpe, bloqueado: boolean): number {
        let dano = Math.round(liquido * g.fator);
        if (bloqueado) {
            dano = dano > 0 ? Math.max(1, Math.floor(dano * DANO_BLOQUEADO)) : 0;
        }
        return aplicarDanoLiquido(o.personagem, dano);
    }

    private acertarDeperto(f: LutadorEmCampo, o: LutadorEmCampo, g: Golpe): void {
        const bloqueado = this.bloqueia(o, g.zona, f.x);
        const info = { critico: false };
        const alvo = new AlvoSubstituto(o.personagem, (liquido, bruto) => {
            info.critico = this.ehCritico(f.personagem, bruto);
            return this.descontar(o, liquido, g, bloqueado);
        });
        const dano = g.id === "habilidade" ? f.personagem.usarHabilidade(alvo) : f.personagem.atacar(alvo);

        f.acertou = true;
        if (g.id === "habilidade") {
            f.energiaPaga = true;
        }
        this.impacto(f, o, g, dano, bloqueado, info.critico);
    }

    private lancar(f: LutadorEmCampo, o: LutadorEmCampo, g: Golpe): void {
        const def = g.projetil!;
        const gravado = { liquido: 0, bruto: 0 };
        const alvo = new AlvoSubstituto(o.personagem, (liquido, bruto) => {
            gravado.liquido = liquido;
            gravado.bruto = bruto;
            return liquido;
        });
        // O personagem calcula o dano agora (e gasta a energia, no caso da habilidade); ele só é aplicado quando o projétil acerta.
        if (g.id === "habilidade") {
            f.personagem.usarHabilidade(alvo);
        } else {
            f.personagem.atacar(alvo);
        }
        f.energiaPaga = true;
        f.acertou = true;

        const critico = this.ehCritico(f.personagem, gravado.bruto);
        this._projeteis.push({
            dono: f.indice,
            tipo: def.tipo,
            golpe: g,
            x: f.x + f.direcao * 18,
            y: f.y + def.alturaDoVoo,
            vx: f.direcao * def.velocidade,
            liquido: gravado.liquido,
            critico,
            largura: def.largura,
            altura: def.altura,
            idade: 0,
        });
        this.emitir({ tipo: "projetil", autor: f.indice, projetil: def.tipo, critico });
    }

    private atualizarProjeteis(): void {
        for (const p of this._projeteis) {
            p.x += p.vx;
            p.idade++;
        }

        // Projéteis de lados opostos que se encontram: o mais forte segue em frente, se forem iguais os dois se anulam.
        for (const p of this._projeteis) {
            for (const q of this._projeteis) {
                if (p.dono < q.dono && Math.abs(p.x - q.x) <= (p.largura + q.largura) / 2 && Math.abs(p.y - q.y) <= (p.altura + q.altura) / 2) {
                    const fp = FORCA_DO_PROJETIL[p.tipo];
                    const fq = FORCA_DO_PROJETIL[q.tipo];
                    if (fp <= fq) {
                        p.idade = -1;
                    }
                    if (fq <= fp) {
                        q.idade = -1;
                    }
                    this.emitir({ tipo: "choque", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
                }
            }
        }

        const restantes: Projetil[] = [];
        for (const p of this._projeteis) {
            if (p.idade < 0) {
                continue;
            }
            const f = this.lutadores[p.dono];
            const o = this.lutadores[outro(p.dono)];
            const meio = (ARENA.larguraDoCorpo + p.largura) / 2;
            const dentroDaArena = p.x > -40 && p.x < ARENA.largura + 40;
            const acertou = this.vulneravel(o)
                && Math.abs(p.x - o.x) <= meio
                && p.y + p.altura / 2 >= o.y
                && p.y - p.altura / 2 <= o.y + o.alturaDoCorpo;

            if (acertou) {
                const bloqueado = this.bloqueia(o, "media", p.x);
                const dano = this.descontar(o, p.liquido, p.golpe, bloqueado);
                this.impacto(f, o, p.golpe, dano, bloqueado, p.critico, p.x, p.y);
            } else if (dentroDaArena) {
                restantes.push(p);
            }
        }
        this._projeteis = restantes;
    }

    /** O que acontece com quem foi atingido: defesa, atordoamento, queda e combo. */
    private impacto(f: LutadorEmCampo, o: LutadorEmCampo, g: Golpe, dano: number, bloqueado: boolean, critico: boolean, x?: number, y?: number): void {
        const px = x ?? o.x - f.direcao * 8;
        const py = y ?? o.y + (g.zona === "alta" ? 58 : g.zona === "baixa" ? 10 : 38);
        const sentido: 1 | -1 = o.x >= f.x ? 1 : -1;

        if (bloqueado) {
            o.empurro += sentido * g.empurrao * 0.12;
            this._pausaDeImpacto = 2;
            this.emitir({ tipo: "golpe", autor: f.indice, alvo: o.indice, x: px, y: py, dano, golpe: g.id, critico: false, bloqueado: true, derrubou: false });
            return;
        }

        o.danoSofrido += dano;
        const continuaCombo = this._combo !== null && this._combo.ativo && this._combo.autor === f.indice && o.estado === "ferido";
        if (continuaCombo) {
            this._combo!.golpes++;
            this._combo!.dano += dano;
        } else {
            this._combo = { autor: f.indice, golpes: 1, dano, ativo: true, idade: 0 };
        }
        const golpesNoCombo = this._combo!.golpes;

        // Atordoar menos a cada golpe do combo impede combos infinitos; o quinto golpe derruba.
        const derruba = g.derruba || o.noAr || golpesNoCombo >= 5;
        o.golpe = null;
        o.pedido = null;
        o.agachado = false;
        o.quadros = 0;
        if (derruba) {
            o.estado = "derrubado";
            o.y = Math.max(o.y, 0.01);
            o.vy = Math.max(o.vy, 5.2);
            o.vx = sentido * 2.2;
            o.empurro = 0;
        } else {
            o.estado = "ferido";
            o.atordoamento = Math.max(6, g.atordoamento - 3 * (golpesNoCombo - 1));
            o.vx = 0;
            o.empurro = sentido * g.empurrao * 0.18;
        }

        const morreu = !o.personagem.estaVivo();
        this._pausaDeImpacto = morreu ? 14 : critico ? 8 : derruba ? 7 : 4;
        this.emitir({ tipo: "golpe", autor: f.indice, alvo: o.indice, x: px, y: py, dano, golpe: g.id, critico, bloqueado: false, derrubou: derruba });
    }

    private atualizarCombo(): void {
        const c = this._combo;
        if (c === null) {
            return;
        }
        const vitima = this.lutadores[outro(c.autor)];
        if (c.ativo && vitima.estado !== "ferido" && vitima.estado !== "derrubado") {
            c.ativo = false;
        }
        if (!c.ativo) {
            c.idade++;
        }
    }

    private vigiarSedeDeSangue(): void {
        for (const l of this.lutadores) {
            const sede = l.personagem instanceof Vampiro && l.personagem.estaComSedeDeSangue() && l.personagem.estaVivo();
            if (sede && !l.sedeDeSangue) {
                this.emitir({ tipo: "sede-de-sangue", autor: l.indice });
            }
            l.sedeDeSangue = sede;
        }
    }

    // ---------------------------------------------------------------------------------------
    // Finalização
    // ---------------------------------------------------------------------------------------

    private registrarSequencia(f: LutadorEmCampo, e: EntradaLuta, ant: EntradaLuta, quadro: number): void {
        const novos: string[] = [];
        const frente = (esquerda: boolean, direita: boolean): string => ((direita && f.direcao === 1) || (esquerda && f.direcao === -1) ? "frente" : "tras");
        if (e.esquerda && !ant.esquerda) {
            novos.push(frente(true, false));
        }
        if (e.direita && !ant.direita) {
            novos.push(frente(false, true));
        }
        if (e.baixo && !ant.baixo) {
            novos.push("baixo");
        }
        if (e.cima && !ant.cima) {
            novos.push("cima");
        }
        if (e.ataque && !ant.ataque) {
            novos.push("ataque");
        }
        if (e.forte && !ant.forte) {
            novos.push("forte");
        }
        if (e.habilidade && !ant.habilidade) {
            novos.push("habilidade");
        }
        if (e.bloqueio && !ant.bloqueio) {
            novos.push("bloqueio");
        }
        for (const token of novos) {
            this._sequencia.push({ token, quadro });
        }
        // Cada comando vale por 1,5 segundo, e só importam os últimos.
        this._sequencia = this._sequencia.filter((s) => quadro - s.quadro <= 90).slice(-SEQUENCIA_DE_FINALIZACAO.length);
    }

    private sequenciaCompleta(): boolean {
        const alvo = SEQUENCIA_DE_FINALIZACAO;
        return this._sequencia.length === alvo.length && this._sequencia.every((s, i) => s.token === alvo[i]);
    }

    // ---------------------------------------------------------------------------------------

    private emitir(evento: EventoLuta): void {
        this._eventos.push(evento);
    }

    private anunciar(texto: string, estilo: "normal" | "forte" | "sangue" = "normal"): void {
        this.emitir({ tipo: "anuncio", texto, estilo });
    }

}
