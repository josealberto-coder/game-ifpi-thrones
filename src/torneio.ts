import { Batalha } from "./batalha.js";
import { Chaveamento, type Confronto, type OpcoesDeChaveamento } from "./chaveamento.js";
import type { Personagem } from "./models/habilidades.js";

export interface ResultadoPartida {
    rodada: number;
    vencedor: Personagem;
    perdedor: Personagem;
    turnos: number;
}

export interface Folga {
    rodada: number;
    personagem: Personagem;
}

export type OpcoesDeTorneio = OpcoesDeChaveamento;

/**
 * Torneio eliminatório 1x1 por turnos, até sobrar um campeão.
 * As chaves ficam em `Chaveamento` (quem enfrenta quem, folgas e rodadas); aqui só se liga uma `Batalha`
 * a cada confronto. Passe `{ sortear: true }` para embaralhar os participantes em vez de usar a ordem da lista.
 *
 * Antes de cada partida a vida volta ao máximo. A energia não volta, porque Jogador não tem como recuperá-la.
 *
 * Na interface: jogue `partidaAtual` como um duelo normal (Batalha) e, quando ela terminar, chame `avancar()`.
 */
export class Torneio {

    private readonly chave: Chaveamento<Personagem>;
    private readonly _partidas: ResultadoPartida[] = [];
    private _partida: Batalha | null = null;

    constructor(participantes: readonly Personagem[], opcoes: OpcoesDeTorneio = {}) {
        this.chave = new Chaveamento(participantes, opcoes);
        if (participantes.some((p) => !p.estaVivo())) {
            throw new Error("Todos os participantes precisam estar vivos para começar.");
        }
        this._partida = this.criarPartida(this.chave.confrontoAtual!);
    }

    /** As chaves do torneio, para a interface desenhar o chaveamento. */
    get chaveamento(): Chaveamento<Personagem> {
        return this.chave;
    }

    get rodada(): number {
        return this.chave.rodada;
    }

    /** O duelo que está acontecendo agora, ou null quando o torneio acabou. */
    get partidaAtual(): Batalha | null {
        return this._partida;
    }

    /** Quem ainda está na disputa da rodada atual. */
    get competidoresDaRodada(): readonly Personagem[] {
        return this.chave.competidoresDaRodada;
    }

    get terminou(): boolean {
        return this.chave.terminou;
    }

    /** O vencedor do torneio, ou null enquanto ele não acabou. */
    get campeao(): Personagem | null {
        return this.chave.campeao;
    }

    /** Resultado de todas as partidas já jogadas, na ordem. */
    get partidas(): readonly ResultadoPartida[] {
        return this._partidas;
    }

    get folgas(): readonly Folga[] {
        return this.chave.folgas.map((f) => ({ rodada: f.rodada, personagem: f.competidor }));
    }

    /** Registra o vencedor da partida atual (que precisa ter terminado) e prepara a próxima. */
    avancar(): Batalha | null {
        const partida = this._partida;
        if (partida === null) {
            throw new Error("O torneio já terminou.");
        }
        if (!partida.terminou) {
            throw new Error("A partida atual ainda não terminou.");
        }

        const confronto = this.chave.confrontoAtual!;
        const vencedor = partida.vencedor!;
        this._partidas.push({
            rodada: confronto.rodada,
            vencedor,
            perdedor: vencedor === confronto.a ? confronto.b : confronto.a,
            turnos: partida.registro.length,
        });

        const proximo = this.chave.registrar(vencedor);
        this._partida = proximo === null ? null : this.criarPartida(proximo);
        return this._partida;
    }

    /** Joga o resto do torneio no automático e devolve o campeão. */
    jogarAutomatico(limiteDeTurnosPorPartida = 1000): Personagem {
        while (this._partida !== null) {
            const partida = this._partida;
            while (!partida.terminou) {
                if (partida.registro.length >= limiteDeTurnosPorPartida) {
                    const confronto = this.chave.confrontoAtual!;
                    throw new Error(`A partida entre ${confronto.a.nome} e ${confronto.b.nome} passou de ${limiteDeTurnosPorPartida} turnos.`);
                }
                partida.jogarAutomatico();
            }
            this.avancar();
        }
        return this.chave.campeao!;
    }

    /** A vida volta ao máximo antes de cada partida, para ninguém entrar na luta já machucado. */
    private criarPartida(confronto: Confronto<Personagem>): Batalha {
        confronto.a.recuperarVida(confronto.a.vidaMaxima);
        confronto.b.recuperarVida(confronto.b.vidaMaxima);
        return new Batalha(confronto.a, confronto.b);
    }

}
