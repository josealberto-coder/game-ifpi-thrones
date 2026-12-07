import { ParticipantesInsuficientesError, PersonagemDuplicadoNoTorneioError, PersonagemMortoError, TorneioFinalizadoError, PartidaNaoFinalizadaError, LimiteDeTurnosError } from "./erros.js";
import { Batalha } from "./batalha.js";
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

/**
 * Torneio eliminatório 1x1 até sobrar um campeão.
 * Em cada rodada os competidores se enfrentam em pares, na ordem da lista (1º x 2º, 3º x 4º...).
 * Com número ímpar, o último folga (passa direto) e abre a rodada seguinte, para não folgar de novo.
 * Antes de cada partida a vida volta ao máximo. A energia não volta, porque Jogador não tem como recuperá-la.
 *
 * Na interface: jogue `partidaAtual` como um duelo normal (Batalha) e, quando ela terminar, chame `avancar()`.
 */
export class Torneio {

    private competidores: Personagem[];
    private vencedoresDaRodada: Personagem[] = [];
    private indiceDoConfronto = 0;
    private _rodada = 1;
    private _partida: Batalha | null = null;
    private _campeao: Personagem | null = null;
    private readonly _partidas: ResultadoPartida[] = [];
    private readonly _folgas: Folga[] = [];

    constructor(participantes: readonly Personagem[]) {
        if (participantes.length < 2) {
            throw new ParticipantesInsuficientesError();
        }
        if (new Set(participantes).size !== participantes.length) {
            throw new PersonagemDuplicadoNoTorneioError();
        }
        if (participantes.some((p) => !p.estaVivo())) {
            throw new PersonagemMortoError();
        }
        this.competidores = [...participantes];
        this.iniciarRodada();
    }

    get rodada(): number {
        return this._rodada;
    }

    /** O duelo que está acontecendo agora, ou null quando o torneio acabou. */
    get partidaAtual(): Batalha | null {
        return this._partida;
    }

    /** Quem ainda está na disputa da rodada atual. */
    get competidoresDaRodada(): readonly Personagem[] {
        return this.competidores;
    }

    get terminou(): boolean {
        return this._campeao !== null;
    }

    /** O vencedor do torneio, ou null enquanto ele não acabou. */
    get campeao(): Personagem | null {
        return this._campeao;
    }

    /** Resultado de todas as partidas já jogadas, na ordem. */
    get partidas(): readonly ResultadoPartida[] {
        return this._partidas;
    }

    get folgas(): readonly Folga[] {
        return this._folgas;
    }

    /** Registra o vencedor da partida atual (que precisa ter terminado) e prepara a próxima. */
    avancar(): Batalha | null {
        const partida = this._partida;
        if (partida === null) {
            throw new TorneioFinalizadoError();
        }
        if (!partida.terminou) {
            throw new PartidaNaoFinalizadaError();
        }

        const [a, b] = this.confrontoAtual();
        const vencedor = partida.vencedor!;
        this._partidas.push({
            rodada: this._rodada,
            vencedor,
            perdedor: vencedor === a ? b : a,
            turnos: partida.registro.length,
        });
        this.vencedoresDaRodada.push(vencedor);
        this.indiceDoConfronto++;

        if (this.indiceDoConfronto * 2 + 1 < this.competidores.length) {
            this.prepararPartida();
        } else {
            this.encerrarRodada();
        }
        return this._partida;
    }

    /** Joga o resto do torneio no automático e devolve o campeão. */
    jogarAutomatico(limiteDeTurnosPorPartida = 1000): Personagem {
        while (this._partida !== null) {
            const partida = this._partida;
            while (!partida.terminou) {
                if (partida.registro.length >= limiteDeTurnosPorPartida) {
                    const [a, b] = this.confrontoAtual();
                    
                    throw new LimiteDeTurnosError(a.nome, b.nome, limiteDeTurnosPorPartida);
                }
                partida.jogarAutomatico();
            }
            this.avancar();
        }
        return this._campeao!;
    }

    private iniciarRodada(): void {
        this.vencedoresDaRodada = [];
        this.indiceDoConfronto = 0;
        const folga = this.folgaDaRodada();
        if (folga !== null) {
            this._folgas.push({ rodada: this._rodada, personagem: folga });
        }
        this.prepararPartida();
    }

    private prepararPartida(): void {
        const [a, b] = this.confrontoAtual();
        a.recuperarVida(a.vidaMaxima);
        b.recuperarVida(b.vidaMaxima);
        this._partida = new Batalha(a, b);
    }

    private encerrarRodada(): void {
        const folga = this.folgaDaRodada();
        const proximos = folga === null ? this.vencedoresDaRodada : [folga, ...this.vencedoresDaRodada];

        if (proximos.length === 1) {
            this._campeao = proximos[0]!;
            this._partida = null;
            return;
        }

        this.competidores = proximos;
        this._rodada++;
        this.iniciarRodada();
    }

    private folgaDaRodada(): Personagem | null {
        return this.competidores.length % 2 === 1 ? this.competidores.at(-1)! : null;
    }

    private confrontoAtual(): [Personagem, Personagem] {
        const i = this.indiceDoConfronto * 2;
        return [this.competidores[i]!, this.competidores[i + 1]!];
    }

}