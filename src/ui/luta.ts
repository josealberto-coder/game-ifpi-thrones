
import { nomeDoGolpe, type EventoLuta, type Indice, type Luta, type LutadorEmCampo } from "../index.js";
import { Controles } from "./controles.js";
import { el, retratoDe } from "./dom.js";
import type { EstadoUI } from "./estado.js";
import { DesenhoDaLuta } from "./luta_desenho.js";
import { aoAbrirTela, irPara, type Tela } from "./navegacao.js";
import type { SessaoLuta } from "./sessoes.js";
import { Som } from "./som.js";

const MS_POR_QUADRO = 1000 / 60;
const MS_DA_APRESENTACAO = 2600;

interface LadoDoHud {
    vida: HTMLElement;
    rastro: HTMLElement;
    energia: HTMLElement;
    pips: HTMLElement;
    /** Vida mostrada na faixa vermelha que acompanha o dano com atraso. */
    atrasada: number;
    vitorias: number;
}

function porId<T extends HTMLElement>(id: string, tipo: new () => T): T | null {
    const elemento = document.getElementById(id);
    return elemento instanceof tipo ? elemento : null;
}

function nomeDoLado(l: LutadorEmCampo): string {
    return l.personagem.nome;
}

/**
 * Tela do Duelo Mortal: liga a mecânica (Luta), o computador, o desenho, o som e os controles.
 * Aqui não há regra de luta: só se lê o estado da Luta para mostrar e se entrega o que foi apertado.
 */
export function iniciarLuta(estado: EstadoUI): void {
    const campo = document.getElementById("luta-campo");
    const tela = porId("luta-canvas", HTMLCanvasElement);
    const hud = document.getElementById("luta-hud");
    const anuncio = document.getElementById("luta-anuncio");
    const combo = document.getElementById("luta-combo");
    const finalizar = document.getElementById("luta-finalizar");
    const apresentacao = document.getElementById("luta-vs");
    const pausaTela = document.getElementById("luta-pausa");
    const ajuda = document.getElementById("luta-ajuda");
    const fim = document.getElementById("luta-fim");
    const fimTexto = document.getElementById("luta-fim-texto");
    const fimDetalhe = document.getElementById("luta-fim-detalhe");
    const botaoPausa = document.getElementById("btn-luta-pausa");
    const botaoSom = document.getElementById("btn-luta-som");
    const botaoRevanche = document.getElementById("btn-luta-revanche");
    const botaoNova = document.getElementById("btn-luta-nova");
    const botaoInicio = document.getElementById("btn-luta-inicio");
    const botaoTorneio = document.getElementById("btn-luta-torneio");
    const botaoSair = document.getElementById("btn-luta-sair");
    if (campo === null || tela === null || hud === null || anuncio === null || combo === null || finalizar === null || apresentacao === null
        || pausaTela === null || ajuda === null || fim === null || fimTexto === null || fimDetalhe === null
        || botaoPausa === null || botaoSom === null || botaoRevanche === null) {
        return;
    }

    const desenho = new DesenhoDaLuta(tela);
    desenho.movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const som = new Som();

    let sessao: SessaoLuta | null = null;
    let lados: [LadoDoHud, LadoDoHud] | null = null;
    let tempoHud: HTMLElement | null = null;
    let rodadaHud: HTMLElement | null = null;
    let frame = 0;
    let rodando = false;
    let pausado = false;
    let ultimo = 0;
    let acumulado = 0;
    let apresentacaoAte = 0;
    let fimMostrado = false;

    const visivel = (): boolean => !campo.hidden && sessao !== null;
    const controles = new Controles(() => visivel() && rodando, () => alternarPausa());
    controles.ligar();

    // Os navegadores só liberam o som depois de um clique ou tecla.
    const liberarSom = (): void => som.ativar();
    window.addEventListener("pointerdown", liberarSom);
    window.addEventListener("keydown", liberarSom);

    // ---------------------------------------------------------------------------------------
    // HUD
    // ---------------------------------------------------------------------------------------

    function construirHud(s: SessaoLuta): void {
        const luta = s.luta;
        hud!.replaceChildren();
        const montar = (indice: Indice): LadoDoHud => {
            const l = luta.lutadores[indice];
            const lado = el("div", indice === 0 ? "hud-lado" : "hud-lado dir");
            const retrato = el("img", "hud-retrato");
            retrato.src = retratoDe(l.personagem.classe);
            retrato.alt = "";
            const info = el("div", "hud-info");
            const nome = el("div", "hud-nome");
            const pips = el("span", "hud-pips");
            pips.setAttribute("aria-label", "Rodadas vencidas");
            nome.append(el("b", undefined, nomeDoLado(l)), el("span", "sub", ` · ${l.personagem.classe}`), pips);
            const vida = el("div", "hud-vida");
            const rastro = el("i", "rastro");
            const cheia = el("i", "cheia");
            vida.append(rastro, cheia);
            vida.setAttribute("role", "progressbar");
            vida.setAttribute("aria-label", `Vida de ${nomeDoLado(l)}`);
            const energia = el("div", "hud-energia");
            const energiaCheia = el("i");
            energia.append(energiaCheia);
            energia.setAttribute("role", "progressbar");
            energia.setAttribute("aria-label", `Energia de ${nomeDoLado(l)}`);
            info.append(nome, vida, energia);
            lado.append(retrato, info);
            hud!.append(lado);
            return { vida: cheia, rastro, energia: energiaCheia, pips, atrasada: 1, vitorias: -1 };
        };
        const a = montar(0);
        const centro = el("div", "hud-centro");
        tempoHud = el("div", "hud-tempo", "60");
        rodadaHud = el("small", undefined, "");
        centro.append(tempoHud, rodadaHud);
        hud!.append(centro);
        const b = montar(1);
        lados = [a, b];
    }

    function atualizarHud(luta: Luta): void {
        if (lados === null || tempoHud === null || rodadaHud === null) {
            return;
        }
        for (const indice of [0, 1] as const) {
            const lado = lados[indice];
            const p = luta.lutadores[indice].personagem;
            const vida = p.vidaMaxima > 0 ? p.vida / p.vidaMaxima : 0;
            const energia = p.energiaMaxima > 0 ? p.energia / p.energiaMaxima : 0;
            lado.vida.style.width = `${(vida * 100).toFixed(1)}%`;
            lado.vida.parentElement?.classList.toggle("baixa", vida <= 0.3 && vida > 0);
            lado.vida.parentElement?.setAttribute("aria-valuenow", String(p.vida));
            lado.vida.parentElement?.setAttribute("aria-valuemax", String(p.vidaMaxima));
            lado.energia.style.width = `${(energia * 100).toFixed(1)}%`;
            lado.energia.parentElement?.setAttribute("aria-valuenow", String(p.energia));
            lado.energia.parentElement?.setAttribute("aria-valuemax", String(p.energiaMaxima));
            // A faixa vermelha desce devagar atrás da vida.
            lado.atrasada = vida >= lado.atrasada ? vida : Math.max(vida, lado.atrasada - 0.006);
            lado.rastro.style.width = `${(lado.atrasada * 100).toFixed(1)}%`;

            const vitorias = luta.lutadores[indice].vitorias;
            if (vitorias !== lado.vitorias) {
                lado.vitorias = vitorias;
                lado.pips.replaceChildren(...Array.from({ length: luta.rodadasParaVencer }, (_, i) => el("i", i < vitorias ? "on" : "")));
            }
        }
        const contando = luta.fase === "apresentacao";
        tempoHud.textContent = String(contando ? Math.max(0, luta.tempoRestante) : luta.tempoRestante);
        tempoHud.classList.toggle("urgente", luta.fase === "luta" && luta.tempoRestante <= 10);
        rodadaHud.textContent = `Rodada ${luta.rodada}`;
    }

    function atualizarCombo(luta: Luta): void {
        const c = luta.combo;
        const mostrar = c !== null && c.golpes >= 2 && (c.ativo || c.idade < 70);
        combo!.classList.toggle("on", mostrar);
        if (c === null || !mostrar) {
            return;
        }
        const autor = luta.lutadores[c.autor];
        const outroLado = luta.lutadores[c.autor === 0 ? 1 : 0];
        combo!.classList.toggle("dir", autor.x > outroLado.x);
        combo!.replaceChildren(el("b", undefined, `${c.golpes} GOLPES`), el("span", undefined, `${c.dano} de dano`));
    }

    function atualizarFinalizacao(luta: Luta): void {
        const d = luta.desfecho;
        const mostrar = luta.fase === "finalizar" && d !== null && d.vencedor !== null && sessao !== null && sessao.cpus[d.vencedor] === null;
        finalizar!.hidden = !mostrar;
        if (!mostrar || d === null || d.vencedor === null) {
            return;
        }
        const vencedor = luta.lutadores[d.vencedor];
        const perdedor = luta.lutadores[d.vencedor === 0 ? 1 : 0];
        const seta = vencedor.direcao === 1 ? "→" : "←";
        const longe = Math.abs(perdedor.x - vencedor.x) > 150;
        const segundos = Math.ceil(luta.quadrosParaFinalizar / 60);
        finalizar!.replaceChildren(
            el("b", undefined, `${seta} ${seta} ↓ + HABILIDADE`),
            el("span", undefined, longe ? "Chegue mais perto!" : `Finalização: ${vencedor.perfil.finalizacao} (${segundos}s)`),
        );
    }

    // ---------------------------------------------------------------------------------------
    // Quadro a quadro
    // ---------------------------------------------------------------------------------------

    function anunciar(texto: string, estilo: "normal" | "forte" | "sangue"): void {
        anuncio!.className = "luta-anuncio";
        anuncio!.textContent = texto;
        void anuncio!.offsetWidth;
        anuncio!.className = `luta-anuncio on ${estilo}`;
    }

    function reagir(eventos: readonly EventoLuta[]): void {
        for (const e of eventos) {
            switch (e.tipo) {
                case "anuncio":
                    anunciar(e.texto, e.estilo);
                    som.tocar(e.estilo === "sangue" ? "fatalidade" : "anuncio");
                    break;
                case "golpe":
                    som.tocar(e.bloqueado ? "bloqueio" : e.critico || e.derrubou ? "pesado" : "golpe");
                    break;
                case "golpe-iniciado":
                    som.tocar("ar");
                    break;
                case "projetil":
                    som.tocar(e.projetil === "fogo" ? "fogo" : "flecha");
                    break;
                case "choque": som.tocar("choque"); break;
                case "pulo": som.tocar("pulo"); break;
                case "queda": som.tocar("queda"); break;
                case "ko": som.tocar("ko"); break;
                case "sem-energia": som.tocar("sem-energia"); break;
                default: break;
            }
        }
    }

    function simular(s: SessaoLuta): void {
        const dois = s.quem === "p1-p2";
        const a = s.cpus[0]?.decidir(s.luta) ?? (dois ? controles.jogador1() : controles.jogadorUnico());
        const b = s.cpus[1]?.decidir(s.luta) ?? controles.jogador2();
        s.luta.passo([a, b]);
        controles.fimDoPasso();
        reagir(s.luta.eventos);
        desenho.processar(s.luta.eventos, s.luta);
    }

    function velocidadeDoTempo(luta: Luta): number {
        // Câmera lenta no golpe final.
        const d = luta.desfecho;
        return luta.fase === "desfecho" && d !== null && d.motivo !== "tempo" ? 0.35 : 1;
    }

    function quadro(agora: number): void {
        frame = requestAnimationFrame(quadro);
        const s = sessao;
        if (s === null) {
            return;
        }
        const luta = s.luta;
        const delta = Math.min(100, agora - ultimo);
        ultimo = agora;

        if (!pausado && agora >= apresentacaoAte) {
            acumulado += delta * velocidadeDoTempo(luta);
            let passos = 0;
            while (acumulado >= MS_POR_QUADRO && passos < 5) {
                acumulado -= MS_POR_QUADRO;
                passos++;
                simular(s);
            }
            acumulado = Math.min(acumulado, MS_POR_QUADRO * 5);
        }
        if (apresentacao!.hidden === false && agora >= apresentacaoAte) {
            apresentacao!.hidden = true;
        }

        desenho.desenhar(luta);
        atualizarHud(luta);
        atualizarCombo(luta);
        atualizarFinalizacao(luta);

        if (luta.terminou && !fimMostrado && luta.quadroDaFase > 70) {
            mostrarFim(s);
        }
    }

    function mostrarFim(s: SessaoLuta): void {
        fimMostrado = true;
        const luta = s.luta;
        const vencedor = luta.indiceDoVencedor;
        if (vencedor === null) {
            return;
        }
        const v = luta.lutadores[vencedor];
        const d = luta.lutadores[vencedor === 0 ? 1 : 0];
        const finalizacoes = luta.historico.filter((r) => r.finalizacao).length;
        const placar = `Rodadas ${v.vitorias} a ${d.vitorias}`;
        const noTorneio = s.contexto !== null;

        fimTexto!.textContent = noTorneio
            ? `${v.personagem.nome} (${v.personagem.classe}) venceu a partida do torneio!`
            : `${v.personagem.nome} (${v.personagem.classe}) venceu o Duelo Mortal!`;
        fimDetalhe!.textContent = `${placar}.${finalizacoes > 0 ? ` Finalizações: ${finalizacoes}.` : ""}`;
        fim!.hidden = false;

        // Numa partida de torneio não há revanche: o resultado vai direto para a chave.
        botaoRevanche!.hidden = noTorneio;
        if (botaoNova !== null) {
            botaoNova.hidden = noTorneio;
        }
        if (botaoInicio !== null) {
            botaoInicio.hidden = noTorneio;
        }
        if (botaoTorneio !== null) {
            botaoTorneio.hidden = !noTorneio;
        }
        if (s.contexto !== null) {
            s.contexto.registrar(vencedor, finalizacoes > 0 ? `${placar} · finalização` : placar);
        }
        (noTorneio ? botaoTorneio ?? botaoRevanche! : botaoRevanche!).focus();
    }

    // ---------------------------------------------------------------------------------------
    // Montagem e controle
    // ---------------------------------------------------------------------------------------

    function construirAjuda(s: SessaoLuta): void {
        ajuda!.replaceChildren();
        const luta = s.luta;
        for (const indice of [0, 1] as const) {
            const l = luta.lutadores[indice];
            const p = l.personagem;
            const humano = s.cpus[indice] === null;
            const caixa = el("div", "box");
            const titulo = el("h2");
            titulo.append(`${p.nome} `, el("span", "sub", `· ${p.classe}`));
            caixa.append(titulo);
            caixa.append(el("p", "sub", l.perfil.resumo));
            caixa.append(el("div", "sub", `Vida ${p.vidaMaxima} · Atq ${p.ataque} · Def ${p.defesa} · Vel ${p.velocidade} · Energia ${p.energiaMaxima}`));

            if (!humano) {
                caixa.append(el("p", undefined, `Controlado pelo computador (${{ facil: "fácil", normal: "normal", dificil: "difícil" }[s.dificuldade]}).`));
            } else {
                const jogador2 = s.quem === "p1-p2" && indice === 1;
                const t = jogador2
                    ? { mover: "← →", pular: "↑", agachar: "↓", ataque: ",", forte: ".", habilidade: "/ (ou ;)", bloqueio: "Shift direito" }
                    : { mover: "A D", pular: "W", agachar: "S", ataque: "F", forte: "G", habilidade: "H", bloqueio: "Shift" };
                const lista = el("dl", "golpes");
                const linha = (tecla: string, nome: string): void => {
                    lista.append(el("dt", undefined, tecla), el("dd", undefined, nome));
                };
                linha(t.mover, "Andar");
                linha(t.pular, "Pular");
                linha(t.agachar, "Agachar");
                linha(t.bloqueio, "Bloquear (agachado, defende golpes baixos)");
                linha(t.ataque, nomeDoGolpe(p, "ataque"));
                linha(t.forte, `${nomeDoGolpe(p, "forte")} (alto, derruba)`);
                linha(`${t.agachar} + ${t.ataque}`, `${nomeDoGolpe(p, "baixo")} (baixo)`);
                linha(`${t.agachar} + ${t.forte}`, `${nomeDoGolpe(p, "ascendente")} (anti-aéreo)`);
                linha(`No ar: ${t.ataque}`, nomeDoGolpe(p, "aereo"));
                linha(t.habilidade, `${nomeDoGolpe(p, "habilidade")} (${p.custoHabilidade} de energia)`);
                caixa.append(lista);
                if (s.quem === "p1-cpu") {
                    caixa.append(el("p", "sub", "Também vale o teclado do Jogador 2 (setas e , . /). Em tela de toque, use os botões."));
                }
            }
            ajuda!.append(caixa);
        }
    }

    function apresentar(s: SessaoLuta): void {
        const luta = s.luta;
        apresentacao!.replaceChildren();
        const lado = (indice: Indice): HTMLElement => {
            const p = luta.lutadores[indice].personagem;
            const bloco = el("div", indice === 0 ? "vs-lado" : "vs-lado dir");
            const imagem = el("img");
            imagem.src = retratoDe(p.classe);
            imagem.alt = "";
            bloco.append(imagem, el("b", undefined, p.nome), el("span", undefined, p.classe));
            return bloco;
        };
        apresentacao!.append(lado(0), el("div", "vs-x", "VS"), lado(1));
        apresentacao!.hidden = false;
    }

    function preparar(s: SessaoLuta): void {
        sessao = s;
        desenho.reiniciar();
        construirHud(s);
        construirAjuda(s);
        fim!.hidden = true;
        // Numa partida de torneio, sair da luta leva de volta à chave.
        if (botaoSair !== null) {
            botaoSair.dataset["ir"] = s.contexto === null ? "modos" : "torneio";
            botaoSair.textContent = s.contexto === null ? "Sair da luta" : "Voltar ao torneio";
        }
        if (botaoTorneio !== null) {
            botaoTorneio.hidden = true;
        }
        if (botaoNova !== null) {
            botaoNova.hidden = true;
        }
        if (botaoInicio !== null) {
            botaoInicio.hidden = true;
        }
        finalizar!.hidden = true;
        combo!.classList.remove("on");
        anuncio!.className = "luta-anuncio";
        fimMostrado = false;
        pausado = false;
        pausaTela!.hidden = true;
        acumulado = 0;
        apresentar(s);
        apresentacaoAte = performance.now() + MS_DA_APRESENTACAO;
        controles.soltarTudo();
        botaoPausa!.textContent = "Pausar";
    }

    function iniciarLaco(): void {
        if (rodando) {
            return;
        }
        rodando = true;
        ultimo = performance.now();
        frame = requestAnimationFrame(quadro);
    }

    function pararLaco(): void {
        rodando = false;
        cancelAnimationFrame(frame);
        controles.soltarTudo();
    }

    function alternarPausa(): void {
        if (sessao === null || sessao.luta.terminou) {
            return;
        }
        pausado = !pausado;
        pausaTela!.hidden = !pausado;
        botaoPausa!.textContent = pausado ? "Continuar" : "Pausar";
        controles.soltarTudo();
    }

    botaoPausa.addEventListener("click", alternarPausa);
    botaoSom.addEventListener("click", () => {
        som.ligado = !som.ligado;
        som.ativar();
        botaoSom.textContent = `Som: ${som.ligado ? "ligado" : "desligado"}`;
        botaoSom.setAttribute("aria-pressed", String(som.ligado));
    });
    botaoRevanche.addEventListener("click", () => {
        if (sessao === null) {
            return;
        }
        estado.luta = sessao.revanche();
        preparar(estado.luta);
    });

    const sairDaLuta = (destino: Tela): void => {
        pararLaco();
        controles.soltarTudo();
        sessao = null;
        estado.luta = null;
        estado.sessao = null;
        estado.reiniciarPartida = null;
        fim!.hidden = true;
        campo!.hidden = true;
        irPara(destino);
    };

    botaoNova?.addEventListener("click", () => sairDaLuta("equipe"));
    botaoInicio?.addEventListener("click", () => sairDaLuta("inicio"));

    // Ao sair durante uma luta avulsa, descarta a sessão. No torneio,
    // a navegação para a chave precisa preservar o fluxo do campeonato.
    botaoSair?.addEventListener("click", () => {
        if (sessao?.contexto === null) {
            estado.luta = null;
            estado.sessao = null;
            estado.reiniciarPartida = null;
            sessao = null;
            pararLaco();
        }
    });

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && rodando && !pausado && sessao !== null && !sessao.luta.terminou) {
            alternarPausa();
        }
    });

    aoAbrirTela("arena", () => {
        const atual = estado.luta;
        if (atual === null) {
            campo.hidden = true;
            pararLaco();
            return;
        }
        campo.hidden = false;
        if (atual !== sessao) {
            preparar(atual);
        } else if (!pausado && sessao !== null && !sessao.luta.terminou) {
            // Voltou de outra tela: continua de onde parou, com a pausa ligada para dar tempo de se preparar.
            alternarPausa();
        }
        iniciarLaco();
    });
    const outras: readonly Tela[] = ["inicio", "menu", "equipe", "modos", "torneio", "regras"];
    for (const t of outras) {
        aoAbrirTela(t, () => {
            campo.hidden = true;
            pararLaco();
        });
    }
}
