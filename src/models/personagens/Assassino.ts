import { Jogador } from "../Jogador.js";
import { causarDanoIgnorandoDefesa, type ComHabilidade, type GeradorAleatorio } from "../habilidades.js";

/**
 * Velocidade e crítico.
 * Vantagem: o mais rápido (ataca primeiro) e com crítico elevado (25% de chance, dano 2,5 vezes maior).
 * Fraqueza: pouca vida e baixa defesa.
 * Habilidade: Ataque Sombrio, um ataque surpresa mais forte em que a defesa do alvo não conta.
 */
export class Assassino extends Jogador implements ComHabilidade {

    static readonly CHANCE_CRITICO = 0.25;
    static readonly MULTIPLICADOR_CRITICO = 2.5;
    static readonly MULTIPLICADOR_ATAQUE_SOMBRIO = 1.5;

    readonly classe = "Assassino";
    readonly nomeAtaque = "Punhalada";
    readonly nomeHabilidade = "Ataque Sombrio";
    readonly custoHabilidade = 30;
    private readonly aleatorio: GeradorAleatorio;

    constructor(nome: string, aleatorio: GeradorAleatorio = Math.random) {
        // vida, ataque, defesa, velocidade, energia
        super(nome, 85, 16, 4, 10, 60);
        this.aleatorio = aleatorio;
    }

    calcularDano(): number {
        const critico = this.aleatorio() < Assassino.CHANCE_CRITICO;
        return Math.round(this.ataque * (critico ? Assassino.MULTIPLICADOR_CRITICO : 1));
    }

    podeUsarHabilidade(): boolean {
        return this.energia >= this.custoHabilidade;
    }

    /** Também pode ser crítico, porque parte do dano normal (calcularDano). */
    usarHabilidade(alvo: Jogador): number {
        if (!this.estaVivo() || !alvo.estaVivo() || !this.gastarEnergia(this.custoHabilidade)) {
            return 0;
        }

        const dano = Math.round(this.calcularDano() * Assassino.MULTIPLICADOR_ATAQUE_SOMBRIO);
        return causarDanoIgnorandoDefesa(alvo, dano);
    }

}
