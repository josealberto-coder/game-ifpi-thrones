import type { Personagem } from "../index.js";

/** Cria um elemento sem usar innerHTML (nomes digitados pelo jogador nunca viram HTML). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
    const elemento = document.createElement(tag);
    if (classe !== undefined) {
        elemento.className = classe;
    }
    if (texto !== undefined) {
        elemento.textContent = texto;
    }
    return elemento;
}

export function barra(rotulo: string, valor: number, maximo: number): HTMLElement {
    const linha = el("div", "st");
    const trilho = el("div", "bar");
    const preenchimento = el("i");
    const percentual = maximo > 0 ? Math.max(0, Math.min(100, (valor / maximo) * 100)) : 0;
    preenchimento.style.width = `${percentual}%`;
    trilho.append(preenchimento);
    trilho.setAttribute("role", "progressbar");
    trilho.setAttribute("aria-label", rotulo);
    trilho.setAttribute("aria-valuemin", "0");
    trilho.setAttribute("aria-valuemax", String(maximo));
    trilho.setAttribute("aria-valuenow", String(valor));
    linha.append(el("span", undefined, rotulo), trilho, el("span", "num", `${valor}/${maximo}`));
    return linha;
}

export function retratoDe(classe: string): string {
    return `assets/personagens/${classe.toLowerCase()}.png`;
}

/** Card de um personagem. `extra` (ex.: um botão) entra no fim da coluna de informações. */
export function criarCard(p: Personagem, compacto: boolean, extra?: HTMLElement): HTMLElement {
    const card = el("div", compacto ? "box card compacto" : "box card");
    if (!p.estaVivo()) {
        card.classList.add("derrotado");
    }

    const retrato = el("img", "pt personagem-sprite");
    retrato.src = retratoDe(p.classe);
    retrato.alt = `Personagem ${p.classe}: ${p.nome}`;
    retrato.loading = "lazy";

    const info = el("div", "col");
    info.style.flex = "1";
    const titulo = el("div");
    titulo.append(el("b", undefined, p.nome), " ", el("span", "sub", `· ${p.classe}`));
    info.append(titulo, barra("Vida", p.vida, p.vidaMaxima), barra("Energia", p.energia, p.energiaMaxima));

    if (!compacto) {
        info.append(el("div", "sub", `Atq ${p.ataque} · Def ${p.defesa} · Vel ${p.velocidade}`));
        const habilidades = el("div", "row");
        habilidades.append(el("span", "chip", p.nomeAtaque), el("span", "chip", `${p.nomeHabilidade} (${p.custoHabilidade} energia)`));
        info.append(habilidades);
    }
    if (extra !== undefined) {
        info.append(extra);
    }

    card.append(retrato, info);
    return card;
}
