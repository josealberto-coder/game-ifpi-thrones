import { Jogador } from "./models/Jogador.js";

/**
 * Recebe o dano já descontada a defesa do alvo (`liquido`) e também o valor que chegou (`bruto`).
 * Devolve o dano que de fato foi aplicado: é esse número que `atacar()` e `usarHabilidade()` devolvem.
 */
export type TratarDano = (liquido: number, bruto: number) => number;

/**
 * Faz de conta que é o oponente, só para os métodos `atacar()` e `usarHabilidade()` dos personagens.
 *
 * Assim a luta em tempo real continua usando as regras de cada classe (crítico, defesa ignorada,
 * roubo de vida, Sede de Sangue) sem copiá-las, e decide sozinha o que fazer com o dano:
 *  - golpe normal: multiplica pelo fator do golpe e aplica no oponente de verdade;
 *  - defendido: aplica só uma fração, e o roubo de vida do Vampiro acompanha o dano que de fato entrou;
 *  - projétil: anota o dano na hora do disparo e só aplica quando acertar;
 *  - manequim (sem `real`): gasta a energia da habilidade que errou o alvo, sem causar dano nem curar ninguém.
 */
export class AlvoSubstituto extends Jogador {

    private readonly _real: Jogador | null;
    private readonly _tratar: TratarDano;

    constructor(real: Jogador | null, tratar: TratarDano) {
        super(real?.nome ?? "Manequim", real?.vida ?? 1, 0, real?.defesa ?? 0, 0, 0);
        this._real = real;
        this._tratar = tratar;
    }

    override get defesa(): number {
        return this._real?.defesa ?? 0;
    }

    override estaVivo(): boolean {
        return this._real?.estaVivo() ?? true;
    }

    calcularDano(): number {
        return 0;
    }

    override receberDano(valor: number): number {
        return this._tratar(Math.max(0, valor - this.defesa), valor);
    }

}

/** Aplica no alvo de verdade um dano que já está descontado da defesa. */
export function aplicarDanoLiquido(alvo: Jogador, liquido: number): number {
    return alvo.receberDano(liquido + alvo.defesa);
}
