import type { Personagem } from "../index.js";
import type { Dificuldade } from "../index.js";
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
    private _quemJoga: QuemJoga = "p1-cpu";
    private _dificuldade: Dificuldade = "normal";
    private _falaJuiz = "Sejam bem-vindos à arena! Que comece o combate!";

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

}
