
export abstract class Jogador {

    private _nome: string;
    private _vida: number;
    private _vidaMaxima: number;
    private _ataque: number;
    private _defesa: number;
    private _velocidade: number;
    private _energia: number;
    private _energiaMaxima: number;

    constructor(
        nome: string,
        vida: number,
        ataque: number,
        defesa: number,
        velocidade: number,
        energia: number
    ) {
        this._nome = nome;
        this._vida = vida;
        this._vidaMaxima = vida;
        this._ataque = ataque;
        this._defesa = defesa;
        this._velocidade = velocidade;
        this._energia = energia;
        this._energiaMaxima = energia;
    }

    get nome(): string {
        return this._nome;
    }

    get vida(): number {
        return this._vida;
    }

    get vidaMaxima(): number {
        return this._vidaMaxima;
    }

    get ataque(): number {
        return this._ataque;
    }

    get defesa(): number {
        return this._defesa;
    }

    get velocidade(): number {
        return this._velocidade;
    }

    get energia(): number {
        return this._energia;
    }

    get energiaMaxima(): number {
        return this._energiaMaxima;
    }

    abstract calcularDano(): number;

    atacar(alvo: Jogador): number {
        if (!this.estaVivo() || !alvo.estaVivo()) {
            return 0;
        }

        return alvo.receberDano(this.calcularDano());
    }

    receberDano(valor: number): number {
        const dano = Math.max(0, valor - this._defesa);
        const danoAplicado = Math.min(dano, this._vida);

        this._vida -= danoAplicado;

        return danoAplicado;
    }

    estaVivo(): boolean {
        return this._vida > 0;
    }

    recuperarVida(valor: number): void {
        if (valor <= 0) {
            return;
        }

        this._vida = Math.min(
            this._vida + valor,
            this._vidaMaxima
        );
    }

    gastarEnergia(valor: number): boolean {
        if (valor <= 0 || valor > this._energia) {
            return false;
        }

        this._energia -= valor;

        return true;
    }


    /** Recupera energia durante o combate sem ultrapassar o limite da classe. */
    recuperarEnergia(valor: number): void {
        if (valor <= 0 || !this.estaVivo()) return;
        this._energia = Math.min(this._energia + valor, this._energiaMaxima);
    }

}
