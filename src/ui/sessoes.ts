import { TorneioFinalizadoError, AlvoNaoSelecionadoError } from "../erros.js";
import {
    Batalha,
    BatalhaEmEquipe,
    ControladorCPU,
    Luta,
    Torneio,
    type Dificuldade,
    type Equipe,
    type Personagem,
    type ResultadoTurno,
    type TipoAcao,
} from "../index.js";

export type FaseSessao = "jogando" | "etapa-encerrada" | "encerrado";

/**
 * O que a tela da arena precisa saber, igual para duelo, equipes e torneio.
 * Cada classe abaixo só adapta Batalha, BatalhaEmEquipe ou Torneio: as regras continuam nelas.
 */
export interface SessaoBatalha {
    readonly titulo: string;
    subtitulo(): string;
    ladoA(): readonly Personagem[];
    ladoB(): readonly Personagem[];
    /** Quem joga agora, ou null se não há ninguém jogando. */
    vezDe(): Personagem | null;
    /** Inimigos que podem receber a ação da vez. */
    alvos(): readonly Personagem[];
    jogar(tipo: TipoAcao, alvo: Personagem | null): ResultadoTurno;
    automatico(): ResultadoTurno;
    fase(): FaseSessao;
    mensagemFinal(): string;
    /** Só faz algo no torneio: passa para a próxima partida. */
    avancar(): string | null;
}

export class SessaoDuelo implements SessaoBatalha {

    readonly titulo = "Duelo";
    private readonly _batalha: Batalha;
    private readonly _a: Personagem;
    private readonly _b: Personagem;

    constructor(a: Personagem, b: Personagem) {
        this._batalha = new Batalha(a, b);
        this._a = a;
        this._b = b;
    }

    subtitulo(): string {
        return `Turno ${this._batalha.registro.length + 1}`;
    }

    ladoA(): readonly Personagem[] {
        return [this._a];
    }

    ladoB(): readonly Personagem[] {
        return [this._b];
    }

    vezDe(): Personagem | null {
        return this._batalha.terminou ? null : this._batalha.vezDe;
    }

    alvos(): readonly Personagem[] {
        return this._batalha.terminou ? [] : [this._batalha.oponente];
    }

    jogar(tipo: TipoAcao): ResultadoTurno {
        return this._batalha.jogar(tipo);
    }

    automatico(): ResultadoTurno {
        return this._batalha.jogarAutomatico();
    }

    fase(): FaseSessao {
        return this._batalha.terminou ? "encerrado" : "jogando";
    }

    mensagemFinal(): string {
        const vencedor = this._batalha.vencedor;
        return vencedor === null ? "" : `${vencedor.nome} venceu o duelo!`;
    }

    avancar(): string | null {
        return null;
    }

}

export class SessaoEquipes implements SessaoBatalha {

    readonly titulo = "Equipes";
    private readonly _batalha: BatalhaEmEquipe;
    private readonly _equipeA: Equipe;
    private readonly _equipeB: Equipe;

    constructor(equipeA: Equipe, equipeB: Equipe) {
        this._batalha = new BatalhaEmEquipe(equipeA, equipeB);
        this._equipeA = equipeA;
        this._equipeB = equipeB;
    }

    subtitulo(): string {
        return `Rodada ${this._batalha.rodada}`;
    }

    ladoA(): readonly Personagem[] {
        return this._equipeA.membros;
    }

    ladoB(): readonly Personagem[] {
        return this._equipeB.membros;
    }

    vezDe(): Personagem | null {
        return this._batalha.terminou ? null : this._batalha.vezDe;
    }

    alvos(): readonly Personagem[] {
        return this._batalha.terminou ? [] : this._batalha.alvosPossiveis;
    }

    jogar(tipo: TipoAcao, alvo: Personagem | null): ResultadoTurno {
        if (alvo === null) {
            throw new AlvoNaoSelecionadoError();
        }
        return this._batalha.jogar(tipo, alvo);
    }

    automatico(): ResultadoTurno {
        return this._batalha.jogarAutomatico();
    }

    fase(): FaseSessao {
        return this._batalha.terminou ? "encerrado" : "jogando";
    }

    mensagemFinal(): string {
        const vencedora = this._batalha.equipeVencedora;
        return vencedora === null ? "" : `${vencedora.nome} venceu a batalha!`;
    }

    avancar(): string | null {
        return null;
    }

}

export class SessaoTorneio implements SessaoBatalha {

    readonly titulo = "Torneio";
    private readonly _torneio: Torneio;
    private _esquerda: Personagem[] = [];
    private _direita: Personagem[] = [];

    constructor(participantes: readonly Personagem[]) {
        this._torneio = new Torneio(participantes);
        this.capturarLados();
    }

    subtitulo(): string {
        const folga = this._torneio.folgas.find((f) => f.rodada === this._torneio.rodada);
        const base = `Rodada ${this._torneio.rodada}`;
        return folga === undefined ? base : `${base} · ${folga.personagem.nome} folga e passa direto`;
    }

    ladoA(): readonly Personagem[] {
        return this._esquerda;
    }

    ladoB(): readonly Personagem[] {
        return this._direita;
    }

    vezDe(): Personagem | null {
        const partida = this._torneio.partidaAtual;
        return partida === null || partida.terminou ? null : partida.vezDe;
    }

    alvos(): readonly Personagem[] {
        const partida = this._torneio.partidaAtual;
        return partida === null || partida.terminou ? [] : [partida.oponente];
    }

    jogar(tipo: TipoAcao): ResultadoTurno {
        return this.partida().jogar(tipo);
    }

    automatico(): ResultadoTurno {
        return this.partida().jogarAutomatico();
    }

    fase(): FaseSessao {
        if (this._torneio.terminou) {
            return "encerrado";
        }
        const partida = this._torneio.partidaAtual;
        return partida !== null && partida.terminou ? "etapa-encerrada" : "jogando";
    }

    mensagemFinal(): string {
        const campeao = this._torneio.campeao;
        if (campeao !== null) {
            return `${campeao.nome} (${campeao.classe}) é o campeão do torneio!`;
        }
        const vencedor = this._torneio.partidaAtual?.vencedor ?? null;
        return vencedor === null ? "" : `${vencedor.nome} venceu a partida.`;
    }

    avancar(): string | null {
        this._torneio.avancar();
        this.capturarLados();
        return this._torneio.terminou ? null : `Rodada ${this._torneio.rodada}: nova partida.`;
    }

    private partida(): Batalha {
        const partida = this._torneio.partidaAtual;
        if (partida === null) {
            throw new TorneioFinalizadoError();
        }
        return partida;
    }

    /** Guarda quem está de cada lado quando a partida começa, para os painéis não trocarem de lugar. */
    private capturarLados(): void {
        const partida = this._torneio.partidaAtual;
        this._esquerda = partida === null ? [] : [partida.vezDe];
        this._direita = partida === null ? [] : [partida.oponente];
    }

}

/** Quem controla cada lutador no Duelo Mortal. */
export type QuemJoga = "p1-cpu" | "p1-p2" | "cpu-cpu";

/**
 * O Duelo Mortal é em tempo real, então não segue o contrato por turnos de SessaoBatalha.
 * Esta classe só junta a Luta (mecânica) com o computador de cada lado, quando houver.
 */
export class SessaoLuta {

    readonly titulo = "Duelo Mortal";
    readonly luta: Luta;
    /** O computador de cada lado, ou null quando é uma pessoa quem joga. */
    readonly cpus: readonly [ControladorCPU | null, ControladorCPU | null];

    constructor(
        private readonly criarA: () => Personagem,
        private readonly criarB: () => Personagem,
        readonly quem: QuemJoga,
        readonly dificuldade: Dificuldade,
    ) {
        this.luta = new Luta(criarA, criarB);
        this.cpus = [
            quem === "cpu-cpu" ? new ControladorCPU(0, dificuldade) : null,
            quem === "p1-p2" ? null : new ControladorCPU(1, dificuldade),
        ];
    }

    /** Uma luta nova com os mesmos lutadores (revanche). */
    revanche(): SessaoLuta {
        return new SessaoLuta(this.criarA, this.criarB, this.quem, this.dificuldade);
    }

}
