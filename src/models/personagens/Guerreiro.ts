
import { Jogador } from "../Jogador";

export class Guerreiro extends Jogador {

    private _forca: number;

    constructor(
        nome: string,
        vida: number,
        ataque: number,
        defesa: number,
        velocidade: number,
        energia: number,
        forca: number
    ) {
        super(nome, vida, ataque, defesa, velocidade, energia);

        this._forca = forca;
    }

    get forca(): number {
        return this._forca;
    }

    calcularDano(): number {
        return this.ataque + this._forca;
    }

    golpePesado(alvo: Jogador): number {
        const custoEnergia = 30;

        if (!this.estaVivo() || !alvo.estaVivo()) {
            return 0;
        }

        if (!this.gastarEnergia(custoEnergia)) {
            return 0;
        }

        const dano = this.calcularDano() * 1.5;

        return alvo.receberDano(dano);
    }

}
