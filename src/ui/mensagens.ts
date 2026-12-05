let temporizador: number | undefined;

/** Mostra a mensagem de um erro lançado pelas regras do jogo (throw/catch), de forma compreensível. */
export function mostrarErro(erro: unknown): void {
    const aviso = document.getElementById("aviso");
    if (aviso === null) {
        return;
    }
    aviso.textContent = erro instanceof Error ? erro.message : "Ocorreu um erro inesperado.";
    aviso.hidden = false;
    window.clearTimeout(temporizador);
    temporizador = window.setTimeout(() => {
        aviso.hidden = true;
    }, 7000);
}

export function limparErro(): void {
    const aviso = document.getElementById("aviso");
    if (aviso !== null) {
        aviso.hidden = true;
    }
}
