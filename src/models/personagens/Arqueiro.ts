import { Jogador } from "../Jogador.js";
import type { ComHabilidade, GeradorAleatorio } from "../habilidades.js";

/**
 * Precisão e crítico.
 * Vantagem: 30% de chance de crítico, que dobra o dano.
 * Fraqueza: pouca vida e defesa, aguenta mal ataques diretos.
 * Habilidade: Flecha Precisa, mira no ponto fraco e é sempre crítica.
 */
export class Arqueiro extends Jogador implements ComHabilidade {

    static readonly CHANCE_CRITICO = 0.3;
    static readonly MULTIPLICADOR_CRITICO = 2;

    readonly classe = "Arqueiro";
    readonly nomeAtaque = "Flechada";
    readonly nomeHabilidade = "Flecha Precisa";
    readonly custoHabilidade = 30;
    private readonly aleatorio: GeradorAleatorio;

    constructor(nome: string, aleatorio: GeradorAleatorio = Math.random) {
        // vida, ataque, defesa, velocidade, energia
        super(nome, 90, 18, 4, 6, 60);
        this.aleatorio = aleatorio;
    }

    calcularDano(): number {
        const critico = this.aleatorio() < Arqueiro.CHANCE_CRITICO;
        return Math.round(this.ataque * (critico ? Arqueiro.MULTIPLICADOR_CRITICO : 1));
    }

    podeUsarHabilidade(): boolean {
        return this.energia >= this.custoHabilidade;
    }

    usarHabilidade(alvo: Jogador): number {
        if (!this.estaVivo() || !alvo.estaVivo() || !this.gastarEnergia(this.custoHabilidade)) {
            return 0;
        }

        return alvo.receberDano(Math.round(this.ataque * Arqueiro.MULTIPLICADOR_CRITICO));
    }

}
