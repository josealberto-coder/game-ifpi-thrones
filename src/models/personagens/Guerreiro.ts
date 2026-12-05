import { Jogador } from "../Jogador.js";
import type { ComHabilidade } from "../habilidades.js";

/**
 * Resistência e força.
 * Vantagem: muita vida e bom dano físico.
 * Fraqueza: o mais lento e com pouca energia (só dá para usar a habilidade uma vez por batalha).
 * Habilidade: Golpe Poderoso, dano físico em dobro.
 */
export class Guerreiro extends Jogador implements ComHabilidade {

    static readonly MULTIPLICADOR_GOLPE_PODEROSO = 2;

    readonly classe = "Guerreiro";
    readonly nomeAtaque = "Espadada";
    readonly nomeHabilidade = "Golpe Poderoso";
    readonly custoHabilidade = 30;
    
    constructor(nome: string) {
        // vida, ataque, defesa, velocidade, energia
        super(nome, 140, 16, 6, 3, 30);
    }

    calcularDano(): number {
        return this.ataque;
    }

    podeUsarHabilidade(): boolean {
        return this.energia >= this.custoHabilidade;
    }

    usarHabilidade(alvo: Jogador): number {
        if (!this.estaVivo() || !alvo.estaVivo() || !this.gastarEnergia(this.custoHabilidade)) {
            return 0;
        }

        return alvo.receberDano(Math.round(this.ataque * Guerreiro.MULTIPLICADOR_GOLPE_PODEROSO));
    }

}