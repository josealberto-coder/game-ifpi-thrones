import type { GeradorAleatorio } from "./models/habilidades.js";

/** Um par que vai se enfrentar na rodada. */
export interface Confronto<T> {
    readonly rodada: number;
    /** Posição do confronto dentro da rodada, começando em 1. */
    readonly numero: number;
    readonly a: T;
    readonly b: T;
}

/** Um confronto que já foi decidido. */
export interface ResultadoDeConfronto<T> extends Confronto<T> {
    readonly vencedor: T;
    readonly perdedor: T;
}

/** Quem passou de rodada sem lutar, por o número de competidores ser ímpar. */
export interface FolgaDaRodada<T> {
    readonly rodada: number;
    readonly competidor: T;
}

/** Um confronto do desenho da chave: pode ainda não ter competidores nem vencedor. */
export interface SlotDeConfronto<T> {
    readonly rodada: number;
    readonly numero: number;
    readonly a: T | null;
    readonly b: T | null;
    readonly vencedor: T | null;
    /** É o confronto que está sendo disputado agora. */
    readonly emAndamento: boolean;
}

/** Uma coluna da chave, pronta para a interface desenhar. */
export interface RodadaDaChave<T> {
    readonly rodada: number;
    /** Nome da etapa: Final, Semifinal, Quartas de final... */
    readonly nome: string;
    /** Quantos competidores entram nesta rodada. */
    readonly competidores: number;
    readonly confrontos: readonly SlotDeConfronto<T>[];
    /** Quem folga nesta rodada, quando já se sabe. */
    readonly folga: T | null;
    readonly temFolga: boolean;
}

export interface OpcoesDeChaveamento {
    /** Embaralha os participantes antes de montar a chave, em vez de usar a ordem recebida. */
    readonly sortear?: boolean;
    /** Sorteio usado para embaralhar. Pode ser trocado nos testes para deixar a chave previsível. */
    readonly aleatorio?: GeradorAleatorio;
}

/**
 * A chave de um torneio eliminatório, sem saber nada de combate.
 * Em cada rodada os competidores se enfrentam em pares, na ordem da chave (1º x 2º, 3º x 4º...).
 * Com número ímpar, o último folga e abre a rodada seguinte, para não folgar de novo.
 *
 * Quem usa a classe decide os confrontos como quiser (por turnos, em tempo real ou sorteando)
 * e informa o resultado em `registrar`, que já prepara o próximo confronto.
 */
export class Chaveamento<T> {

    private readonly _participantes: readonly T[];
    private readonly _resultados: ResultadoDeConfronto<T>[] = [];
    private readonly _folgas: FolgaDaRodada<T>[] = [];
    private readonly _tamanhos: readonly number[];
    private competidores: readonly T[];
    private vencedoresDaRodada: T[] = [];
    private indiceDoConfronto = 0;
    private _rodada = 1;
    private _campeao: T | null = null;

    constructor(participantes: readonly T[], opcoes: OpcoesDeChaveamento = {}) {
        if (participantes.length < 2) {
            throw new Error("O torneio precisa de pelo menos dois participantes.");
        }
        if (new Set(participantes).size !== participantes.length) {
            throw new Error("O mesmo participante não pode entrar duas vezes no torneio.");
        }

        const ordenados = opcoes.sortear === true
            ? embaralhar(participantes, opcoes.aleatorio ?? Math.random)
            : [...participantes];
        this._participantes = ordenados;
        this.competidores = ordenados;
        this._tamanhos = tamanhosDasRodadas(ordenados.length);
        this.registrarFolgaDaRodada();
    }

    /** Os participantes na ordem da chave, já sorteada quando for o caso. */
    get participantes(): readonly T[] {
        return this._participantes;
    }

    get rodada(): number {
        return this._rodada;
    }

    get totalDeRodadas(): number {
        return this._tamanhos.length;
    }

    /** O confronto que está sendo disputado, ou null quando o torneio acabou. */
    get confrontoAtual(): Confronto<T> | null {
        if (this._campeao !== null || !this.temConfronto(this.indiceDoConfronto)) {
            return null;
        }
        const i = this.indiceDoConfronto * 2;
        return {
            rodada: this._rodada,
            numero: this.indiceDoConfronto + 1,
            a: this.competidores[i]!,
            b: this.competidores[i + 1]!,
        };
    }

    /** Quem ainda está na disputa da rodada atual. */
    get competidoresDaRodada(): readonly T[] {
        return this.competidores;
    }

    /** Quem folga na rodada atual, ou null quando o número de competidores é par. */
    get folgaDaRodada(): T | null {
        return this.competidores.length % 2 === 1 ? this.competidores.at(-1)! : null;
    }

    get folgas(): readonly FolgaDaRodada<T>[] {
        return this._folgas;
    }

    /** Todos os confrontos já decididos, na ordem em que aconteceram. */
    get resultados(): readonly ResultadoDeConfronto<T>[] {
        return this._resultados;
    }

    get terminou(): boolean {
        return this._campeao !== null;
    }

    /** O campeão, ou null enquanto o torneio não acabou. */
    get campeao(): T | null {
        return this._campeao;
    }

    /** Quem já perdeu, na ordem em que foi eliminado. */
    get eliminados(): readonly T[] {
        return this._resultados.map((r) => r.perdedor);
    }

    /** A chave inteira, rodada por rodada, com os confrontos que ainda não têm competidores definidos. */
    get estrutura(): readonly RodadaDaChave<T>[] {
        return this._tamanhos.map((competidores, indice) => {
            const rodada = indice + 1;
            return {
                rodada,
                nome: nomeDaRodada(rodada, competidores, this._tamanhos.length),
                competidores,
                confrontos: this.slotsDaRodada(rodada, competidores),
                folga: this._folgas.find((f) => f.rodada === rodada)?.competidor ?? null,
                temFolga: competidores % 2 === 1,
            };
        });
    }

    /**
     * Registra quem ganhou o confronto atual e prepara o próximo.
     * Devolve o novo confronto, ou null quando o torneio termina.
     */
    registrar(vencedor: T): Confronto<T> | null {
        const confronto = this.confrontoAtual;
        if (confronto === null) {
            throw new Error("O torneio já terminou.");
        }
        if (vencedor !== confronto.a && vencedor !== confronto.b) {
            throw new Error("O vencedor precisa ser um dos dois competidores do confronto.");
        }

        this._resultados.push({
            ...confronto,
            vencedor,
            perdedor: vencedor === confronto.a ? confronto.b : confronto.a,
        });
        this.vencedoresDaRodada.push(vencedor);
        this.indiceDoConfronto++;

        if (!this.temConfronto(this.indiceDoConfronto)) {
            this.encerrarRodada();
        }
        return this.confrontoAtual;
    }

    /** Há um par de competidores nesta posição da rodada? */
    private temConfronto(indice: number): boolean {
        return indice * 2 + 1 < this.competidores.length;
    }

    private encerrarRodada(): void {
        const folga = this.folgaDaRodada;
        const proximos = folga === null ? this.vencedoresDaRodada : [folga, ...this.vencedoresDaRodada];

        if (proximos.length === 1) {
            this._campeao = proximos[0]!;
            return;
        }

        this.competidores = proximos;
        this.vencedoresDaRodada = [];
        this.indiceDoConfronto = 0;
        this._rodada++;
        this.registrarFolgaDaRodada();
    }

    private registrarFolgaDaRodada(): void {
        const folga = this.folgaDaRodada;
        if (folga !== null) {
            this._folgas.push({ rodada: this._rodada, competidor: folga });
        }
    }

    private slotsDaRodada(rodada: number, competidores: number): SlotDeConfronto<T>[] {
        const quantidade = Math.floor(competidores / 2);
        return Array.from({ length: quantidade }, (_, i) => {
            const numero = i + 1;
            if (rodada < this._rodada) {
                const decidido = this._resultados.find((r) => r.rodada === rodada && r.numero === numero);
                return {
                    rodada,
                    numero,
                    a: decidido?.a ?? null,
                    b: decidido?.b ?? null,
                    vencedor: decidido?.vencedor ?? null,
                    emAndamento: false,
                };
            }
            if (rodada > this._rodada) {
                return { rodada, numero, a: null, b: null, vencedor: null, emAndamento: false };
            }
            return {
                rodada,
                numero,
                a: this.competidores[i * 2] ?? null,
                b: this.competidores[i * 2 + 1] ?? null,
                vencedor: this.vencedoresDaRodada[i] ?? null,
                emAndamento: !this.terminou && i === this.indiceDoConfronto,
            };
        });
    }

}

/** Quantos competidores entram em cada rodada, da primeira até a decisão. */
function tamanhosDasRodadas(participantes: number): readonly number[] {
    const tamanhos: number[] = [];
    let atual = participantes;
    while (atual > 1) {
        tamanhos.push(atual);
        atual = Math.ceil(atual / 2);
    }
    return tamanhos;
}

/**
 * Nome da etapa pela distância até a decisão.
 * "Quartas" e "oitavas" só aparecem quando o número de competidores corresponde de verdade;
 * numa chave de cinco, por exemplo, a primeira etapa é só "Rodada 1".
 */
export function nomeDaRodada(rodada: number, competidores: number, totalDeRodadas: number): string {
    const faltam = totalDeRodadas - rodada;
    if (faltam === 0) {
        return "Final";
    }
    if (faltam === 1) {
        return "Semifinal";
    }
    if (faltam === 2 && competidores >= 7) {
        return "Quartas de final";
    }
    if (faltam === 3 && competidores >= 13) {
        return "Oitavas de final";
    }
    return `Rodada ${rodada}`;
}

/** Embaralhamento de Fisher-Yates, com o sorteio recebido de fora para dar para testar. */
function embaralhar<T>(itens: readonly T[], aleatorio: GeradorAleatorio): T[] {
    const copia = [...itens];
    for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(aleatorio() * (i + 1));
        const atual = copia[i]!;
        copia[i] = copia[j]!;
        copia[j] = atual;
    }
    return copia;
}
