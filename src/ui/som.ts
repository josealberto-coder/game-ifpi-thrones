export type NomeDoSom = "golpe" | "pesado" | "bloqueio" | "ar" | "fogo" | "flecha" | "choque" | "pulo" | "queda" | "ko" | "anuncio" | "fatalidade" | "sem-energia";

/** Efeitos sonoros do Duelo Mortal, sintetizados na hora (nenhum arquivo de áudio). */
export class Som {

    ligado = true;
    private contexto: AudioContext | null = null;
    private ruido: AudioBuffer | null = null;

    /** Os navegadores só liberam o áudio depois de um clique ou tecla: chame a partir de um deles. */
    ativar(): void {
        if (this.contexto === null) {
            const Construtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (Construtor === undefined) {
                return;
            }
            this.contexto = new Construtor();
            const tamanho = this.contexto.sampleRate;
            this.ruido = this.contexto.createBuffer(1, tamanho, this.contexto.sampleRate);
            const dados = this.ruido.getChannelData(0);
            for (let i = 0; i < tamanho; i++) {
                dados[i] = Math.random() * 2 - 1;
            }
        }
        if (this.contexto.state === "suspended") {
            void this.contexto.resume();
        }
    }

    tocar(nome: NomeDoSom): void {
        const ctx = this.contexto;
        if (!this.ligado || ctx === null || ctx.state !== "running") {
            return;
        }
        switch (nome) {
            case "golpe":
                this.chiado(0.09, "lowpass", 1800, 300, 0.5);
                this.tom("sine", 150, 60, 0.1, 0.5);
                break;
            case "pesado":
                this.chiado(0.18, "lowpass", 1400, 120, 0.7);
                this.tom("sine", 110, 40, 0.22, 0.8);
                break;
            case "bloqueio":
                this.tom("square", 900, 450, 0.06, 0.15);
                this.chiado(0.05, "highpass", 2500, 2500, 0.25);
                break;
            case "ar":
                this.chiado(0.1, "bandpass", 700, 1800, 0.12);
                break;
            case "fogo":
                this.chiado(0.5, "bandpass", 400, 1400, 0.3);
                this.tom("sawtooth", 180, 90, 0.4, 0.12);
                break;
            case "flecha":
                this.chiado(0.12, "highpass", 1800, 4000, 0.18);
                break;
            case "choque":
                this.chiado(0.12, "bandpass", 1500, 600, 0.35);
                break;
            case "pulo":
                this.tom("sine", 260, 520, 0.09, 0.12);
                break;
            case "queda":
                this.tom("sine", 90, 35, 0.2, 0.6);
                this.chiado(0.12, "lowpass", 500, 100, 0.4);
                break;
            case "ko":
                this.tom("sawtooth", 220, 40, 0.9, 0.35);
                this.tom("sine", 70, 30, 0.9, 0.7);
                this.chiado(0.4, "lowpass", 900, 80, 0.5);
                break;
            case "anuncio":
                this.tom("sawtooth", 130, 120, 0.35, 0.2);
                this.tom("square", 65, 60, 0.35, 0.18);
                break;
            case "fatalidade":
                this.tom("sawtooth", 90, 45, 1.4, 0.35);
                this.tom("sawtooth", 135, 60, 1.4, 0.2);
                this.chiado(1, "lowpass", 2000, 100, 0.5);
                break;
            case "sem-energia":
                this.tom("square", 160, 110, 0.12, 0.12);
                break;
        }
    }

    private tom(tipo: OscillatorType, de: number, ate: number, duracao: number, volume: number): void {
        const ctx = this.contexto;
        if (ctx === null) {
            return;
        }
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const ganho = ctx.createGain();
        osc.type = tipo;
        osc.frequency.setValueAtTime(de, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, ate), t + duracao);
        ganho.gain.setValueAtTime(volume * 0.5, t);
        ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);
        osc.connect(ganho).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + duracao + 0.02);
    }

    private chiado(duracao: number, filtro: BiquadFilterType, de: number, ate: number, volume: number): void {
        const ctx = this.contexto;
        if (ctx === null || this.ruido === null) {
            return;
        }
        const t = ctx.currentTime;
        const fonte = ctx.createBufferSource();
        fonte.buffer = this.ruido;
        const f = ctx.createBiquadFilter();
        f.type = filtro;
        f.frequency.setValueAtTime(de, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(20, ate), t + duracao);
        const ganho = ctx.createGain();
        ganho.gain.setValueAtTime(volume * 0.5, t);
        ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);
        fonte.connect(f).connect(ganho).connect(ctx.destination);
        fonte.start(t);
        fonte.stop(t + duracao + 0.02);
    }

}
