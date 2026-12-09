
import type { Personagem } from "../index.js";
import type { Dificuldade } from "../index.js";
import type { Campeonato, MotorDeTorneio } from "./campeonato.js";
import type { QuemJoga, SessaoBatalha, SessaoLuta } from "./sessoes.js";

export type ModoId = "torneio" | "equipes" | "duelo" | "mortal";

/** Só o que a interface precisa lembrar entre as telas. Nenhuma regra de batalha fica aqui. */
export class EstadoUI {

    private readonly _naEquipe = new Set<string>();
    private readonly _lados = new Map<string, string>();
    private _modo: ModoId = "torneio";
    private _sessao: SessaoBatalha | null = null;
    private _alvo: Personagem | null = null;
    private _log: string[] = [];
    private _luta: SessaoLuta | null = null;
    private _reiniciarPartida: (() => void) | null = null;
    private _quemJoga: QuemJoga = "p1-cpu";
    private _dificuldade: Dificuldade = "normal";
    private _falaJuiz = "Sejam bem-vindos à arena! Que comece o combate!";
    private _campeonato: Campeonato | null = null;
    private _motorDoTorneio: MotorDeTorneio = "arcade";
    private _sortearChave = true;
    private _seuCombatente: string | null = null;

    estaNaEquipe(id: string): boolean {
        return this._naEquipe.has(id);
    }

    incluir(id: string): void {
        this._naEquipe.add(id);
    }

    alternar(id: string): void {
        if (this._naEquipe.has(id)) {
            this._naEquipe.delete(id);
        } else {
            this._naEquipe.add(id);
        }
    }

    get modo(): ModoId {
        return this._modo;
    }

    set modo(valor: ModoId) {
        this._modo = valor;
    }

    lado(id: string): string | undefined {
        return this._lados.get(id);
    }

    definirLado(id: string, valor: string): void {
        this._lados.set(id, valor);
    }

    get sessao(): SessaoBatalha | null {
        return this._sessao;
    }

    set sessao(valor: SessaoBatalha | null) {
        this._sessao = valor;
        this._alvo = null;
        this._log = [];
    }

    get alvo(): Personagem | null {
        return this._alvo;
    }

    set alvo(valor: Personagem | null) {
        this._alvo = valor;
    }

    get log(): string[] {
        return this._log;
    }

    /** A luta em tempo real em andamento (Duelo Mortal). Não usa `sessao`, que é só dos modos por turnos. */
    get luta(): SessaoLuta | null {
        return this._luta;
    }

    set luta(valor: SessaoLuta | null) {
        this._luta = valor;
    }

    /** Função que cria uma nova partida com as escolhas e configurações atuais. */
    get reiniciarPartida(): (() => void) | null {
        return this._reiniciarPartida;
    }

    set reiniciarPartida(valor: (() => void) | null) {
        this._reiniciarPartida = valor;
    }

    get quemJoga(): QuemJoga {
        return this._quemJoga;
    }

    set quemJoga(valor: QuemJoga) {
        this._quemJoga = valor;
    }

    get falaJuiz(): string { return this._falaJuiz; }

    set falaJuiz(valor: string) { this._falaJuiz = valor; }

    get dificuldade(): Dificuldade {
        return this._dificuldade;
    }

    set dificuldade(valor: Dificuldade) {
        this._dificuldade = valor;
    }

    /** O torneio em andamento, com a chave e o histórico. */
    get campeonato(): Campeonato | null {
        return this._campeonato;
    }

    set campeonato(valor: Campeonato | null) {
        this._campeonato = valor;
    }

    get motorDoTorneio(): MotorDeTorneio {
        return this._motorDoTorneio;
    }

    set motorDoTorneio(valor: MotorDeTorneio) {
        this._motorDoTorneio = valor;
    }

    get sortearChave(): boolean {
        return this._sortearChave;
    }

    set sortearChave(valor: boolean) {
        this._sortearChave = valor;
    }

    /** Id do combatente que você controla no torneio arcade; null para assistir a tudo. */
    get seuCombatente(): string | null {
        return this._seuCombatente;
    }

    set seuCombatente(valor: string | null) {
        this._seuCombatente = valor;
    }

}
