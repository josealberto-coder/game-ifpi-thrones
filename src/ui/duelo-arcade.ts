import type { Personagem } from "../index.js";
import { el } from "./dom.js";

interface LutadorRuntime {
    personagem: Personagem;
    elemento: HTMLElement;
    sprite: HTMLCanvasElement;
    x: number;
    y: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    bloqueando: boolean;
    proximoGolpe: number;
    proximoDash: number;
    ultimoToqueEsquerda: number;
    ultimoToqueDireita: number;
    hitstunAte: number;
    energiaTick: number;
    jumpStartedAt: number;
    jumpBufferUntil: number;
    lastGroundedAt: number;
    landingUntil: number;
    landingStrength: number;
    jumpHeld: boolean;
    estado: "idle" | "walk" | "jump" | "punch" | "kick" | "hit" | "special" | "block" | "dash" | "ko" | "victory";
    fimEstado: number;
    inicioEstado: number;
    barraVida: HTMLElement;
    textoVida: HTMLElement;
    barraEnergia: HTMLElement;
    textoEnergia: HTMLElement;
}

const GRAVIDADE = 1800;
const CHAO = 0;
const ALCANCE = 145;
const DISTANCIA_CORPO = .075;

/** Duelo arcade em tempo real. Usa os mesmos objetos de personagem e suas regras de dano/habilidade. */
export function iniciarDueloArcade(palco: HTMLElement, a: Personagem, b: Personagem): () => void {
    palco.replaceChildren();
    palco.classList.add("arena-arcade");

    const fundo = el("div", "arena-fundo-detalhe");
    const placar = el("div", "arcade-hud");
    const timer = el("div", "arcade-timer", "99");
    const barraHud = (p: Personagem, lado: "p1" | "p2") => {
        const painel = el("div", `hud-player ${lado}`);
        const nome = el("div", "hud-nome", `${p.nome} · ${p.classe}`);
        const vida = el("div", "hud-trilho vida");
        const vidaFill = el("i");
        vida.append(vidaFill);
        const vidaTexto = el("span", "hud-numero", `${p.vida}/${p.vidaMaxima}`);
        const energia = el("div", "hud-trilho energia");
        const energiaFill = el("i");
        energia.append(energiaFill);
        const energiaTexto = el("span", "hud-energia-numero", `ENERGIA ${p.energia}`);
        painel.append(nome, vida, vidaTexto, energia, energiaTexto);
        return { painel, vidaFill, vidaTexto, energiaFill, energiaTexto };
    };
    const hudA = barraHud(a, "p1");
    const hudB = barraHud(b, "p2");
    placar.append(hudA.painel, timer, hudB.painel);

    const aviso = el("div", "arcade-anuncio", "ROUND 1 · FIGHT!");
    const piso = el("div", "arena-piso");
    const fighters = el("div", "arena-fighters");
    const efeitos = el("div", "arena-efeitos");
    const controles = el("div", "arcade-controles");
    const instrucoes = el("div", "arcade-instrucoes", "P1: A/D mover · W pular (passe por cima) · J soco · K chute · L especial · S defender · SHIFT/double tap: dash");
    const botoes = el("div", "arcade-botoes");
    const btn = (rotulo: string, acao: string, classe = "") => {
        const botao = el("button", `arcade-btn ${classe}`, rotulo);
        botao.type = "button";
        botao.dataset["acao"] = acao;
        botoes.append(botao);
    };
    btn("◀", "left"); btn("PULAR", "jump"); btn("▶", "right"); btn("SOCO", "punch", "ataque"); btn("CHUTE", "kick", "ataque"); btn("DEFESA", "block"); btn("ESPECIAL", "special", "especial"); btn("DASH", "dash");
    controles.append(instrucoes, botoes);
    palco.append(fundo, placar, aviso, piso, fighters, efeitos, controles);

    const criarLutador = (p: Personagem, lado: "esquerda" | "direita", x: number, hud: ReturnType<typeof barraHud>): LutadorRuntime => {
        const figura = el("div", `arcade-lutador ${lado}`);
        const sombra = el("div", "lutador-sombra");
        const sprite = document.createElement("canvas");
        sprite.className = "arcade-sprite-modelo";
        sprite.width = 384; sprite.height = 432;
        sprite.setAttribute("role", "img");
        sprite.setAttribute("aria-label", `${p.nome}, ${p.classe}`);
        const rotulo = el("div", "arcade-nome", p.nome);
        figura.dataset["classe"] = p.classe.toLowerCase();
        figura.append(sombra, sprite, rotulo);
        fighters.append(figura);
        return { personagem: p, elemento: figura, sprite, x, y: CHAO, vx: 0, vy: 0, facing: lado === "esquerda" ? 1 : -1, bloqueando: false, proximoGolpe: 0, proximoDash: 0, ultimoToqueEsquerda: 0, ultimoToqueDireita: 0, hitstunAte: 0, energiaTick: performance.now(), jumpStartedAt: 0, jumpBufferUntil: 0, lastGroundedAt: performance.now(), landingUntil: 0, landingStrength: 0, jumpHeld: false, estado: "idle", fimEstado: 0, inicioEstado: performance.now(), barraVida: hud.vidaFill, textoVida: hud.vidaTexto, barraEnergia: hud.energiaFill, textoEnergia: hud.energiaTexto };
    };
    const p1 = criarLutador(a, "esquerda", .24, hudA);
    const p2 = criarLutador(b, "direita", .76, hudB);
    let encerrado = false;
    let ultimo = performance.now();
    let tempo = 99;
    let ultimoSegundo = ultimo;
    let raf = 0;
    const timers = new Set<number>();
    let aiProximo = ultimo + 800;
    const teclas = new Set<string>();
    const pressionadas = new Set<string>();
    let comboCount = 0;
    let comboAt = 0;
    let comboOwner: LutadorRuntime | null = null;
    let hitstopAte = 0;
    let cameraShake = 0;

    const atualizarEstado = (l: LutadorRuntime, estado: LutadorRuntime["estado"], duracao = 0) => {
        l.estado = estado;
        l.inicioEstado = performance.now();
        l.fimEstado = l.inicioEstado + duracao;
        l.elemento.dataset["estado"] = estado;
    };
    const efeito = (x: number, texto: string, tipo = "impacto") => {
        const e = el("span", `efeito-golpe ${tipo}`, texto);
        e.style.left = `${x * 100}%`;
        efeitos.append(e);
        window.setTimeout(() => e.remove(), 700);
    };
    const atualizarHud = (l: LutadorRuntime) => {
        const p = l.personagem;
        l.barraVida.style.width = `${Math.max(0, p.vida / p.vidaMaxima * 100)}%`;
        l.textoVida.textContent = `${p.vida}/${p.vidaMaxima}`;
        l.barraEnergia.style.width = `${p.energiaMaxima ? p.energia / p.energiaMaxima * 100 : 0}%`;
        l.textoEnergia.textContent = `ENERGIA ${p.energia}`;
    };
    const alcanceEspecial = (l: LutadorRuntime): number => ({
        Guerreiro: .22, Mago: .68, Arqueiro: .82, Assassino: .31, Vampiro: .42,
    }[l.personagem.classe] ?? .3);
    const alcanceBasico = (l: LutadorRuntime, tipo: "punch" | "kick"): number => {
        const classe = l.personagem.classe;
        if (tipo === "kick") return .17;
        // Mago e Arqueiro atacam à distância também no golpe básico.
        if (classe === "Mago") return .43;
        if (classe === "Arqueiro") return .52;
        if (classe === "Assassino") return .14;
        return .115;
    };
    const acertar = (atacante: LutadorRuntime, defensor: LutadorRuntime, tipo: "punch" | "kick" | "special") => {
        const agora = performance.now();
        if (agora < atacante.proximoGolpe || agora < atacante.hitstunAte || encerrado || !atacante.personagem.estaVivo() || !defensor.personagem.estaVivo()) return;
        if (tipo === "special" && !atacante.personagem.podeUsarHabilidade()) {
            efeito(atacante.x, "SEM ENERGIA", "falha");
            return;
        }
        const classe = atacante.personagem.classe;
        // O golpe sempre começa voltado para o adversário, esteja ele à esquerda
        // ou à direita. A orientação fica estável durante toda a animação para
        // a espada e os demais golpes não inverterem no meio do movimento.
        atacante.facing = defensor.x >= atacante.x ? 1 : -1;
        const ataqueDistancia = tipo !== "kick" && (classe === "Mago" || classe === "Arqueiro");
        const alcanceAtual = tipo === "special" ? alcanceEspecial(atacante) : alcanceBasico(atacante, tipo);
        if (Math.abs(atacante.x - defensor.x) > alcanceAtual) return;
        if (atacante.y > .12 && tipo === "special") return;

        // Antecipação antes da hitbox: o golpe só causa dano no frame ativo, não no pressionar da tecla.
        atacante.proximoGolpe = agora + (tipo === "special" ? 1350 : tipo === "kick" ? 520 : 330);
        const investida = classe === "Assassino" ? .23 : classe === "Guerreiro" ? .17 : .06;
        atacante.vx = atacante.facing * (tipo === "special" ? investida * .35 : ataqueDistancia ? .025 : investida);
        atualizarEstado(atacante, tipo === "special" ? "special" : tipo, tipo === "special" ? 720 : tipo === "kick" ? 430 : 340);
        const chamada = tipo === "special" ? ({ Guerreiro: "CORTE TITÂNICO!", Mago: "CANALIZANDO MAGIA!", Arqueiro: "MIRA PERFEITA!", Vampiro: "SEDE DE SANGUE!", Assassino: "SUMIÇO NAS SOMBRAS!" } as Record<string,string>)[classe] : "";
        if (chamada) efeito(atacante.x, chamada, "especial");
        else if (classe === "Guerreiro" && tipo !== "special") efeito(atacante.x, "⚔", "movimento");
        // Projéteis próprios de cada classe à distância; o dano só entra no frame de impacto.
        if (ataqueDistancia) criarProjetil(atacante, defensor, classe === "Mago" ? "magia" : "flecha");
        if (classe === "Assassino" && tipo === "special") {
            efeito(atacante.x, "✦ SOMBRA ✦", "especial");
            atacante.vx = atacante.facing * .42;
        }
        if (classe === "Vampiro" && tipo === "special") efeito(atacante.x, "🩸", "especial");

        const atrasoImpacto = ataqueDistancia ? (tipo === "special" ? 420 : 270) : (tipo === "special" ? 230 : tipo === "kick" ? 190 : 135);
        const agendado = window.setTimeout(() => {
            if (encerrado || !atacante.personagem.estaVivo() || !defensor.personagem.estaVivo()) return;
            const distanciaNoImpacto = Math.abs(atacante.x - defensor.x);
            if (distanciaNoImpacto > alcanceAtual + .055) {
                efeito(atacante.x, "ERROU!", "falha");
                return;
            }
            let dano = 0;
            if (tipo === "special") {
                dano = atacante.personagem.usarHabilidade(defensor.personagem);
                const rotulo = classe === "Arqueiro" ? "FLECHA PRECISA!" : classe === "Mago" ? "BOLA DE FOGO!" : classe === "Vampiro" ? "ROUBO DE VIDA!" : classe === "Assassino" ? "ATAQUE SOMBRIO!" : "GOLPE PODEROSO!";
                efeito((atacante.x + defensor.x) / 2, rotulo, "especial");
                if (classe === "Vampiro") efeito(atacante.x, "☠", "especial");
                if (classe === "Assassino") efeito(atacante.x, "✦ ✦", "especial");
                if (classe === "Guerreiro") efeito((atacante.x + defensor.x) / 2, "⚔", "impacto");
            } else {
                dano = atacante.personagem.atacar(defensor.personagem);
                efeito((atacante.x + defensor.x) / 2, tipo === "kick" ? "CHUTE!" : atacante.personagem.nomeAtaque.toUpperCase(), tipo);
            }
            if (dano > 0) {
                const agoraImpacto = performance.now();
                if (comboOwner === atacante && agoraImpacto - comboAt < 1650) comboCount++;
                else { comboOwner = atacante; comboCount = 1; }
                comboAt = agoraImpacto;
                if (comboCount >= 2) efeito((atacante.x + defensor.x) / 2, `${comboCount} HIT COMBO!`, tipo === "special" ? "especial" : "combo");
                if (defensor.bloqueando) {
                    const mitigado = Math.ceil(dano * .55);
                    defensor.personagem.recuperarVida(dano - mitigado);
                    efeito(defensor.x, "BLOCK!", "bloqueio");
                    // Bloqueio bem-sucedido reduz o recuo e cria uma janela curta de contra-ataque.
                    defensor.hitstunAte = agoraImpacto + 90;
                } else {
                    defensor.hitstunAte = agoraImpacto + (tipo === "special" ? 360 : 245);
                }
                atualizarEstado(defensor, defensor.bloqueando ? "block" : "hit", 330);
                defensor.vx = (atacante.x < defensor.x ? 1 : -1) * (defensor.bloqueando ? .11 : tipo === "special" ? .40 : .29);
                hitstopAte = agoraImpacto + (tipo === "special" ? 82 : 52);
                cameraShake = tipo === "special" ? 2 : 1.25;
                palco.classList.remove("arena-impacto"); void palco.offsetWidth; palco.classList.add("arena-impacto");
                atualizarHud(defensor);
                atualizarHud(atacante);
            }
            if (!defensor.personagem.estaVivo()) {
                atualizarEstado(defensor, "ko");
                atualizarEstado(atacante, "victory");
                encerrado = true;
                aviso.textContent = `K.O. · ${atacante.personagem.nome.toUpperCase()} VENCEU!`;
                aviso.classList.add("vitoria");
                efeito(defensor.x, "K.O.", "ko");
                instrucoes.textContent = "COMBATE ENCERRADO · Inicie uma nova batalha para jogar novamente.";
            }
        }, atrasoImpacto);
        timers.add(agendado);
    };
    const criarProjetil = (origem: LutadorRuntime, alvo: LutadorRuntime, tipo: "magia" | "flecha") => {
        const proj = el("i", `arcade-projetil ${tipo}`);
        proj.style.left = `${origem.x * 100}%`;
        proj.style.top = `${Math.max(24, 74 - origem.y * 100)}%`;
        efeitos.append(proj);
        proj.style.top = `${Math.max(24, 74 - origem.y * 100)}%`;
        requestAnimationFrame(() => { proj.style.left = `${alvo.x * 100}%`; });
        const id = window.setTimeout(() => { proj.remove(); timers.delete(id); }, 520);
        timers.add(id);
    };
    const dash = (l: LutadorRuntime, direcao?: -1 | 1) => {
        const agora = performance.now();
        if (agora < l.proximoDash || !l.personagem.estaVivo() || agora < l.hitstunAte) return;
        l.proximoDash = agora + 720;
        l.vx = (direcao ?? l.facing) * (1.15 + l.personagem.velocidade * .035);
        l.bloqueando = false;
        atualizarEstado(l, "dash", 230);
        efeito(l.x, "DASH", "movimento");
    };
    const pular = (l: LutadorRuntime) => {
        const agora = performance.now();
        if (!l.personagem.estaVivo() || agora < l.hitstunAte) return;
        // Pequena janela de tolerância na borda e buffer: o comando não se perde perto do pouso.
        const noChao = l.y <= CHAO + .001;
        if (!noChao && agora - l.lastGroundedAt > 115) {
            l.jumpBufferUntil = agora + 145;
            return;
        }
        // Impulso maior para saltos visivelmente mais altos, com pequenas diferenças por classe.
        // A gravidade continua controlando o arco, evitando um salto que pareça teleporte.
        const impulsoClasse: Record<string, number> = { Guerreiro: 18, Mago: 48, Arqueiro: 34, Vampiro: 24, Assassino: 56 };
        l.vy = -(850 + l.personagem.velocidade * 8 + (impulsoClasse[l.personagem.classe] ?? 24));
        l.jumpStartedAt = agora;
        l.jumpBufferUntil = 0;
        l.jumpHeld = true;
        l.bloqueando = false;
        l.vx += l.facing * (l.personagem.classe === "Assassino" ? .08 : .025);
        atualizarEstado(l, "jump", 1200);
        efeito(l.x, "✦", l.personagem.classe === "Mago" ? "especial" : "poeira");
    };
    const acaoP1 = (acao: string) => {
        if (acao === "left") teclas.add("a");
        else if (acao === "right") teclas.add("d");
        else if (acao === "jump") pular(p1);
        else if (acao === "punch") acertar(p1, p2, "punch");
        else if (acao === "kick") acertar(p1, p2, "kick");
        else if (acao === "special") acertar(p1, p2, "special");
        else if (acao === "dash") dash(p1);
        else if (acao === "block") { p1.bloqueando = true; atualizarEstado(p1, "block"); }
    };
    const keydown = (ev: KeyboardEvent) => {
        const k = ev.key.toLowerCase();
        if (["a", "d", "w", "s", "j", "k", "l", "shift", "arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)) ev.preventDefault();
        const tecla = ({ arrowleft: "a", arrowright: "d", arrowup: "w", arrowdown: "s" } as Record<string, string>)[k] ?? k;
        teclas.add(tecla);
        if (pressionadas.has(k)) return;
        pressionadas.add(k);
        if (tecla === "w") pular(p1);
        if (tecla === "s") { p1.bloqueando = true; atualizarEstado(p1, "block"); }
        if (k === "j") acertar(p1, p2, "punch");
        if (k === "k") acertar(p1, p2, "kick");
        if (k === "l") acertar(p1, p2, "special");
        if (k === "shift") dash(p1);
        if (tecla === "a") { if (performance.now() - p1.ultimoToqueEsquerda < 260) dash(p1, -1); p1.ultimoToqueEsquerda = performance.now(); }
        if (tecla === "d") { if (performance.now() - p1.ultimoToqueDireita < 260) dash(p1, 1); p1.ultimoToqueDireita = performance.now(); }
    };
    const keyup = (ev: KeyboardEvent) => {
        const k = ev.key.toLowerCase();
        const tecla = ({ arrowleft: "a", arrowright: "d", arrowup: "w", arrowdown: "s" } as Record<string, string>)[k] ?? k;
        teclas.delete(tecla); pressionadas.delete(k);
        if (tecla === "s") p1.bloqueando = false;
        if (tecla === "w") {
            p1.jumpHeld = false;
            // Soltar o botão no início da subida corta parte do impulso, permitindo saltos curtos.
            if (p1.vy < -120) p1.vy *= .62;
        }
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    botoes.addEventListener("pointerdown", (ev) => {
        const botao = (ev.target as HTMLElement).closest<HTMLButtonElement>("button[data-acao]");
        const acao = botao?.dataset["acao"];
        if (!acao) return;
        acaoP1(acao);
        if (acao === "left" || acao === "right") teclas.add(acao === "left" ? "a" : "d");
        if (acao === "block") p1.bloqueando = true;
    });
    botoes.addEventListener("pointerup", (ev) => { const botao = (ev.target as HTMLElement).closest<HTMLButtonElement>("button[data-acao]"); if (botao?.dataset["acao"] === "left") teclas.delete("a"); if (botao?.dataset["acao"] === "right") teclas.delete("d"); if (botao?.dataset["acao"] === "block") p1.bloqueando = false; if (botao?.dataset["acao"] === "jump") { p1.jumpHeld = false; if (p1.vy < -180) p1.vy *= .68; } });
    botoes.addEventListener("pointerleave", () => { teclas.delete("a"); teclas.delete("d"); p1.bloqueando = false; });

    // Spritesheets 16-bit exclusivos: cada classe tem silhueta, paleta e acessórios próprios.
    // Cada folha contém seis quadros: idle, walk, punch, kick, block e special.
    const spritesPorClasse: Record<string, HTMLImageElement> = {};
    const spritePronto = new Set<string>();
    // Os sprites de Vampiro e Assassino foram desenhados olhando para o lado
    // oposto ao dos demais. A direção lógica do lutador continua sendo 1 (direita)
    // ou -1 (esquerda); este fator corrige somente a orientação nativa da arte.
    const orientacaoNativaSprite: Record<string, 1 | -1> = {
        Guerreiro: 1,
        Mago: 1,
        Arqueiro: 1,
        Vampiro: -1,
        Assassino: -1,
    };
    const arquivosSprite: Record<string, string> = {
        Guerreiro: "guerreiro-sprites-polido.png",
        Mago: "mago-sprites-polido.png",
        Arqueiro: "arqueiro-sprites-polido.png",
        Assassino: "assassino-sprites-polido.png",
        Vampiro: "vampiro-sprites-polido.png",
    };
    for (const [classe, arquivo] of Object.entries(arquivosSprite)) {
        const imagem = new Image();
        imagem.src = `./assets/sprites/${arquivo}`;
        imagem.onload = () => spritePronto.add(classe);
        spritesPorClasse[classe] = imagem;
    }

    const desenharModelo = (l: LutadorRuntime, agora: number) => {
        const c = l.sprite.getContext("2d");
        if (!c) return;
        const w = l.sprite.width, h = l.sprite.height;
        c.clearRect(0, 0, w, h);
        const t = agora / 1000;
        // Renderiza os cinco personagens com o mesmo padrão 16-bit e seis poses animadas.
        const classe = l.personagem.classe;
        const spriteClasse = spritesPorClasse[classe];
        if (spriteClasse && spritePronto.has(classe)) {
            const quadros: Record<string, number> = { idle: 0, walk: 1, jump: 1, dash: 1, punch: 2, kick: 3, block: 4, hit: 4, special: 5, victory: 5, ko: 4 };
            const quadro = quadros[l.estado] ?? 0;
            const larguraQuadro = spriteClasse.width / 6;
            const recorteX = quadro * larguraQuadro;
            const direcaoVisual = l.facing * (orientacaoNativaSprite[classe] ?? 1);
            c.save();
            c.translate(w / 2, h - 8);
            c.scale(direcaoVisual, 1);
            const altura = spriteClasse.height;
            const largura = larguraQuadro;
            // A posição vertical já é aplicada no elemento HTML; aqui animamos apenas a pose.
            const salto = 0;
            const noAr = l.y > .002 || l.vy < -1;
            const faseSalto = !noAr ? "ground" : l.vy < -115 ? "subida" : l.vy > 115 ? "descida" : "topo";
            const tempoSalto = agora - l.jumpStartedAt;
            const alturaRelativa = Math.min(1, l.y / .42);
            const velocidadeVertical = Math.max(-1, Math.min(1, l.vy / 900));
            c.imageSmoothingEnabled = false;
            // Sombra fica no chão: encolhe e perde opacidade conforme o lutador ganha altura.
            c.save();
            c.globalAlpha = Math.max(.10, .48 - alturaRelativa * .34);
            c.fillStyle = "#08060c";
            c.beginPath(); c.ellipse(0, -4, 72 * (1 - alturaRelativa * .48), 11 * (1 - alturaRelativa * .22), 0, 0, Math.PI * 2); c.fill();
            if (noAr) {
                c.globalAlpha = .16 + (1 - alturaRelativa) * .12;
                c.strokeStyle = classe === "Mago" ? "#64eaff" : classe === "Vampiro" ? "#b91d38" : classe === "Arqueiro" ? "#b8e879" : "#c9b49a";
                c.lineWidth = 3; c.beginPath(); c.ellipse(0, -4, 72 * (1 - alturaRelativa * .48), 11, 0, 0, Math.PI * 2); c.stroke();
            }
            c.restore();
            // Preparação, extensão, ápice e aterrissagem têm silhuetas diferentes.
            let escalaX = 1, escalaY = 1, inclinacao = 0, deslocamentoPose = 0;
            if (noAr) {
                // Pose contínua guiada pela velocidade: alonga na impulsão, flutua no ápice
                // e recolhe pernas/tronco na descida, sem saltos bruscos entre quadros.
                const faseAbertura = Math.min(1, Math.abs(velocidadeVertical));
                if (faseSalto === "subida") {
                    escalaX = 1 - faseAbertura * .075;
                    escalaY = 1 + faseAbertura * .12;
                    inclinacao = classe === "Assassino" ? -.105 : classe === "Arqueiro" ? -.065 : -.035;
                    deslocamentoPose = -Math.sin(Math.min(1, tempoSalto / 170) * Math.PI) * 5;
                                    } else if (faseSalto === "topo") {
                    const suspensao = 1 - Math.min(1, Math.abs(l.vy) / 115);
                    escalaX = 1 + suspensao * .035;
                    escalaY = 1 - suspensao * .045;
                    deslocamentoPose = -4 - Math.sin(tempoSalto / 115) * 2;
                } else {
                    escalaX = 1 + faseAbertura * .065;
                    escalaY = 1 - faseAbertura * .085;
                    inclinacao = classe === "Guerreiro" ? .075 : classe === "Arqueiro" ? .035 : .018;
                    deslocamentoPose = 3 + faseAbertura * 3;
                }
                // Silhuetas de voo próprias de cada classe.
                if (classe === "Guerreiro") { escalaX *= faseSalto === "descida" ? 1.035 : 1; }
                if (classe === "Mago") { deslocamentoPose -= 4 + Math.sin(tempoSalto / 125) * 3; inclinacao *= .35; }
                if (classe === "Arqueiro") { escalaX *= .97; inclinacao += faseSalto === "descida" ? .025 : -.02; }
                if (classe === "Vampiro") { escalaX *= faseSalto === "descida" ? 1.055 : 1.025; deslocamentoPose -= Math.sin(tempoSalto / 90) * 2; }
                if (classe === "Assassino") { escalaX *= .93; escalaY *= 1.055; inclinacao -= faseSalto === "descida" ? .035 : .015; }
            } else if (agora < l.landingUntil) {
                const restante = (l.landingUntil - agora) / 230;
                const impacto = l.landingStrength * Math.sin((1 - restante) * Math.PI);
                escalaX = 1 + impacto * .17; escalaY = 1 - impacto * .23;
                deslocamentoPose = impacto * 7;
                inclinacao = Math.sin((1 - restante) * Math.PI * 2) * impacto * .025;
            } else if (l.estado === "jump" && tempoSalto < 115) {
                const preparacao = 1 - tempoSalto / 115;
                escalaX = 1 + preparacao * .10; escalaY = 1 - preparacao * .17;
                deslocamentoPose = preparacao * 4;
            }
            // Afterimage pixelado do Assassino durante dash, sem rotação ou blur da textura.
            if (classe === "Assassino" && l.estado === "dash") {
                c.save(); c.globalAlpha = .28; c.filter = "brightness(.35) sepia(.35) hue-rotate(185deg)";
                c.drawImage(spriteClasse, recorteX, 0, larguraQuadro, spriteClasse.height, -largura / 2 - direcaoVisual * 22, -altura + salto, largura, altura); c.restore();
            }
            c.save();
            c.translate(0, salto + deslocamentoPose);
            c.rotate(inclinacao);
            c.scale(escalaX, escalaY);
            c.shadowColor = "rgba(0,0,0,.82)"; c.shadowBlur = 0;

            // Animação segura do corpo durante corrida, salto e aterrissagem.
            // Importante: não dividimos mais o sprite em metades esquerda/direita.
            // Esse recorte fazia uma das pernas desaparecer quando os segmentos
            // cruzavam o eixo central. O corpo superior e a parte inferior agora
            // usam recortes de largura COMPLETA, preservando as duas pernas.
            const andando = l.estado === "walk" && !noAr;
            const pulando = noAr;
            const aterrissando = agora < l.landingUntil;
            const impacto = aterrissando ? l.landingStrength : 0;
            const inicioPernas = classe === "Mago" ? 382 : 300;

            // A parte superior permanece inteira. A metade inferior é separada em
            // duas faixas com sobreposição central: cada perna ganha seu próprio
            // pivô e ciclo, sem recortes laterais que façam um pé desaparecer.
            const inicio = inicioPernas;
            const alturaInferior = altura - inicio;
            const sobreposicao = 12;
            const meio = larguraQuadro / 2;
            const fasePasso = t * (classe === "Assassino" ? 13.5 : classe === "Guerreiro" ? 9.5 : 11.5);
            const passada = andando ? Math.sin(fasePasso) : 0;
            const fatorPassada: Record<string, number> = { Guerreiro: .78, Mago: .34, Arqueiro: 1.08, Vampiro: .58, Assassino: 1.22 };
            const amplitude = fatorPassada[classe] ?? .8;
            const subida = pulando ? Math.max(0, Math.min(1, -l.vy / 650)) : 0;
            const descida = pulando ? Math.max(0, Math.min(1, l.vy / 760)) : 0;
            const suspensao = pulando ? Math.max(0, 1 - Math.abs(l.vy) / 210) : 0;
            const alturaVoo = Math.max(0, Math.min(1, l.y / .42));
            const classeSalto: Record<string, number> = { Guerreiro: .90, Mago: .58, Arqueiro: 1.12, Vampiro: .82, Assassino: 1.24 };
            const fatorClasse = classeSalto[classe] ?? 1;
            const recolher = pulando
                ? Math.max(0, (0.12 + subida * .18 + suspensao * .48 + descida * .10) * fatorClasse) * (1 - descida * alturaVoo * .52)
                : impacto * .22;
            const elevacaoPernas = pulando ? 4 + subida * 7 + suspensao * 15 * fatorClasse + descida * 3 : impacto * 5;
            const compressaoPernas = pulando ? 1 - Math.min(.10, recolher * .07) + descida * .015 : 1 - impacto * .04;
            const anguloBase = pulando ? recolher * (classe === "Assassino" ? .72 : .54) : andando ? passada * .19 * amplitude : 0;
            const anguloEsquerda = pulando ? -anguloBase * (1 - descida * .35) : aterrissando ? impacto * .07 : anguloBase;
            const anguloDireita = pulando ? anguloBase * (1 - descida * .35) : aterrissando ? -impacto * .07 : -anguloBase;
            const elevacaoEsquerda = andando ? Math.max(0, passada) * 5 * amplitude : elevacaoPernas;
            const elevacaoDireita = andando ? Math.max(0, -passada) * 5 * amplitude : elevacaoPernas;

            c.drawImage(spriteClasse, recorteX, 0, larguraQuadro, inicio + sobreposicao,
                -largura / 2, -altura, largura, inicio + sobreposicao);

            const desenharPerna = (lado: "esquerda" | "direita", angulo: number, elevacao: number) => {
                const xOrigem = lado === "esquerda" ? 0 : meio - sobreposicao;
                const larguraOrigem = lado === "esquerda" ? meio + sobreposicao : meio + sobreposicao;
                const xDestino = xOrigem - meio;
                // Pivôs afastados do centro mantêm as duas pernas visíveis mesmo
                // quando cruzam durante a passada ou o recolhimento do salto.
                const pivoX = lado === "esquerda" ? -largura * .17 : largura * .17;
                const pivoY = -altura + inicio + 5;
                c.save();
                c.translate(pivoX, pivoY);
                c.translate(0, -elevacao);
                c.rotate(angulo);
                c.scale(1, compressaoPernas);
                c.drawImage(spriteClasse, recorteX + xOrigem, inicio - sobreposicao,
                    larguraOrigem, alturaInferior + sobreposicao,
                    xDestino - pivoX, -5, larguraOrigem, alturaInferior + sobreposicao);
                c.restore();
            };
            // Perna de trás primeiro; a da frente é desenhada depois para uma
            // sobreposição consistente, sem buracos transparentes na cintura.
            desenharPerna("esquerda", anguloEsquerda, elevacaoEsquerda);
            desenharPerna("direita", anguloDireita, elevacaoDireita);
            c.restore();
            // Pequenos rastros de ar/energia em blocos, com cor e ritmo da classe.
            if (noAr) {
                const corSalto: Record<string, string> = { Guerreiro: "#f5c75e", Mago: "#58eaff", Arqueiro: "#b8e879", Vampiro: "#d52b4c", Assassino: "#8e9bd0" };
                const cor = corSalto[classe] ?? "#ffffff";
                const pulsar = (Math.floor(agora / 75) % 3);
                c.save(); c.globalAlpha = faseSalto === "topo" ? .72 : .42;
                c.fillStyle = cor;
                if (classe === "Mago" || classe === "Vampiro") {
                    for (let i = 0; i < 4; i++) { const ang = t * 3 + i * Math.PI / 2; const r = 58 + pulsar * 4; c.fillRect(Math.cos(ang) * r - 3, -altura * .52 + Math.sin(ang) * 35, 5, 5); }
                } else {
                    c.fillRect(-largura * .30 - pulsar * 4, -altura * .28, 4, 4);
                    c.fillRect(largura * .27 + pulsar * 3, -altura * .48, 3, 3);
                }
                c.restore();
            }
            // Poeira de aterrissagem em dois arcos curtos, sem desfocar a arte pixelada.
            if (agora < l.landingUntil) {
                const progresso = 1 - (l.landingUntil - agora) / 230;
                c.save(); c.globalAlpha = (1 - progresso) * .65; c.fillStyle = classe === "Mago" ? "#7deaff" : "#c6b39b";
                const espalhar = progresso * 46;
                c.fillRect(-espalhar - 12, -7 - progresso * 12, 5, 4);
                c.fillRect(espalhar + 7, -9 - progresso * 8, 4, 4);
                c.restore();
            }
            // VFX por classe desenhados em blocos inteiros para respeitar a grade 16-bit.
            const pixel = (x: number, y: number, cor: string, tamanho = 3) => { c.fillStyle = cor; c.fillRect(Math.round(x), Math.round(y), tamanho, tamanho); };
            if (classe === "Guerreiro" && l.estado === "idle") {
                const shine = ((t % 3.5) / 3.5) * (largura + altura) - altura;
                c.save(); c.globalAlpha = .48; c.strokeStyle = "#FFF394"; c.lineWidth = 3;
                c.beginPath(); c.moveTo(shine, -altura + 30); c.lineTo(shine + 72, -40); c.stroke(); c.restore();
            }
            if (classe === "Mago") {
                const pulse = Math.floor((Math.sin(t * 5) + 1) * 2);
                for (let i = 0; i < 5; i++) {
                    const x = -112 + ((i * 47 + Math.floor(t * 22)) % 210);
                    const y = -300 - ((i * 31 + Math.floor(t * 17)) % 105);
                    pixel(x, y, ["#38E8FF", "#FF73E6", "#FFF394"][i % 3]!, i % 2 ? 2 : 3);
                }
                pixel(-112, -366, "#B8FFFF", 4 + pulse);
            }
            if (classe === "Arqueiro" && l.estado === "special") {
                c.save(); c.strokeStyle = "#D9FF9C"; c.lineWidth = 2; c.shadowColor = "#B8ED75"; c.shadowBlur = 0;
                c.beginPath(); c.moveTo(24, -270); c.lineTo(150, -270); c.stroke();
                c.fillStyle = "#F4FFD4"; c.beginPath(); c.moveTo(158, -270); c.lineTo(145, -276); c.lineTo(145, -264); c.fill(); c.restore();
            }
            if (classe === "Vampiro") {
                c.save(); c.globalAlpha = .24 + (Math.sin(t * 4) + 1) * .09; c.strokeStyle = "#D91426"; c.lineWidth = 4;
                c.strokeRect(-largura / 2 + 35, -altura + 34, largura - 70, altura - 62); c.restore();
                for (let i = 0; i < 4; i++) pixel(-75 + i * 34, -110 - ((Math.floor(t * 18) + i * 19) % 120), "#A8141E", 2);
            }
            if (classe === "Assassino" && (l.estado === "dash" || l.estado === "special")) {
                pixel(-58, -240, "#FFFFFF", 3); pixel(-43, -244, "#FFFFFF", 2);
                c.save(); c.strokeStyle = "#D0D8E4"; c.lineWidth = 2; c.beginPath(); c.moveTo(20, -230); c.lineTo(72, -284); c.moveTo(20, -284); c.lineTo(72, -230); c.stroke(); c.restore();
            }
            // Assinaturas visuais de cada classe durante movimento e ataques.
            if (classe === "Guerreiro" && (l.estado === "punch" || l.estado === "kick" || l.estado === "special")) {
                c.save(); c.strokeStyle = "#ffe18a"; c.lineWidth = l.estado === "special" ? 9 : 5; c.globalAlpha = .8;
                c.beginPath(); c.arc(55, -205, l.estado === "special" ? 92 : 62, -.9, .65); c.stroke(); c.restore();
            }
            if (classe === "Mago" && (l.estado === "special" || l.estado === "punch")) {
                c.save(); c.globalAlpha = .75; c.fillStyle = "#54eaff";
                for (let i=0;i<8;i++) { const ang=t*4+i*Math.PI/4; const r=34+(i%3)*12; c.fillRect(Math.cos(ang)*r-3,-285+Math.sin(ang)*r-3,6,6); }
                c.restore();
            }
            if (classe === "Arqueiro" && (l.estado === "special" || l.estado === "punch")) {
                c.save(); c.strokeStyle = "#dfff9a"; c.lineWidth = l.estado === "special" ? 5 : 3; c.globalAlpha=.9;
                c.beginPath(); c.moveTo(28,-270); c.lineTo(175,-270); c.stroke(); c.restore();
            }
            if (classe === "Vampiro" && (l.estado === "special" || l.estado === "hit")) {
                c.save(); c.globalAlpha=.55; c.strokeStyle="#e51d3c"; c.lineWidth=5;
                c.beginPath(); c.arc(0,-220,95+Math.sin(t*12)*8,t*2,t*2+Math.PI*1.5); c.stroke(); c.restore();
            }
            if (classe === "Assassino" && (l.estado === "dash" || l.estado === "special")) {
                c.save(); c.globalAlpha=.65; c.strokeStyle="#9cb9ff"; c.lineWidth=7;
                c.beginPath(); c.moveTo(-95,-210); c.lineTo(25,-210); c.moveTo(-70,-245); c.lineTo(55,-245); c.stroke(); c.restore();
            }
            // O Guerreiro empunha a espada com uma animação própria: prepara o
            // golpe atrás do ombro, acelera o corte em diagonal e termina com
            // uma pequena recuperação. A lâmina é desenhada em camadas pixeladas.
            if (classe === "Guerreiro" && (l.estado === "punch" || l.estado === "special")) {
                const duracaoGolpe = l.estado === "special" ? 720 : 340;
                const progresso = Math.max(0, Math.min(1, (agora - l.inicioEstado) / duracaoGolpe));
                const forte = l.estado === "special";
                const antecipacao = Math.min(1, progresso / .20);
                const corte = Math.max(0, Math.min(1, (progresso - .18) / .56));
                const suave = corte * corte * (3 - 2 * corte);
                const recuperacao = Math.max(0, (progresso - .78) / .22);
                // O repouso acompanha a espada já desenhada no sprite; o golpe
                // gira a lâmina para a frente e para baixo em um arco amplo.
                const angulo = -.86 - antecipacao * .22 + suave * 1.92 + recuperacao * .12;
                const punhoX = -8 + antecipacao * 3;
                const punhoY = -170 - antecipacao * 5 + recuperacao * 4;
                const comprimento = forte ? 238 : 224;

                // Inclinação curta do braço/ombro acompanha o peso da espada.
                c.save();
                c.globalAlpha = .95;
                c.translate(punhoX, punhoY);
                c.rotate(angulo);
                c.lineCap = "square";
                // Cabo e pomo.
                c.fillStyle = "#24170f"; c.fillRect(-13, -5, 28, 10);
                c.fillStyle = "#b77b32"; c.fillRect(-10, -7, 5, 14);
                c.fillStyle = "#f5d27a"; c.fillRect(-15, -8, 4, 16);
                // Guarda da espada.
                c.fillStyle = "#5b3518"; c.fillRect(10, -17, 8, 34);
                c.fillStyle = "#f3c75a"; c.fillRect(12, -15, 4, 30);
                // Lâmina: contorno escuro, aço sombreado e fio luminoso.
                c.beginPath(); c.moveTo(17, -11); c.lineTo(comprimento - 20, -8); c.lineTo(comprimento + 8, 0); c.lineTo(comprimento - 20, 8); c.lineTo(17, 11); c.closePath();
                c.fillStyle = "#17202a"; c.fill();
                c.beginPath(); c.moveTo(20, -7); c.lineTo(comprimento - 22, -5); c.lineTo(comprimento + 3, 0); c.lineTo(comprimento - 22, 5); c.lineTo(20, 7); c.closePath();
                const metal = c.createLinearGradient(0, -8, 0, 8);
                metal.addColorStop(0, "#ffffff"); metal.addColorStop(.32, "#cfe5f2"); metal.addColorStop(.72, "#7f9baa"); metal.addColorStop(1, "#eaf6ff");
                c.fillStyle = metal; c.fill();
                c.fillStyle = "#ffffff"; c.fillRect(25, -5, comprimento - 47, 2);
                c.fillStyle = "#657b89"; c.fillRect(34, 4, comprimento - 58, 2);
                c.restore();

                // Rastro curvo aparece somente na fase ativa do corte, não durante
                // a preparação, para dar leitura clara ao tempo do ataque.
                if (progresso > .25 && progresso < .82) {
                    const intensidade = Math.sin(Math.min(1, (progresso - .25) / .57) * Math.PI);
                    c.save();
                    c.globalAlpha = (forte ? .82 : .58) * intensidade;
                    c.strokeStyle = forte ? "#fff0a0" : "#ffe6a0";
                    c.lineWidth = forte ? 12 : 8;
                    c.beginPath(); c.arc(punhoX, punhoY, forte ? 208 : 194, -.98, -.98 + suave * 1.88); c.stroke();
                    c.strokeStyle = "#ffffff"; c.lineWidth = 2;
                    c.beginPath(); c.arc(punhoX, punhoY, forte ? 216 : 202, -.92, -.92 + suave * 1.82); c.stroke();
                    c.restore();
                }
                // Pequenos pixels de brilho no instante em que a lâmina acelera.
                if (progresso > .42 && progresso < .72) {
                    const brilho = 1 - Math.abs(progresso - .57) / .15;
                    c.save(); c.globalAlpha = Math.max(0, brilho) * .9;
                    c.fillStyle = "#fff8cf";
                    const pontaX = punhoX + Math.cos(angulo) * comprimento;
                    const pontaY = punhoY + Math.sin(angulo) * comprimento;
                    c.fillRect(Math.round(pontaX), Math.round(pontaY), 7, 7);
                    c.fillRect(Math.round(pontaX - 13), Math.round(pontaY + 9), 4, 4);
                    c.fillRect(Math.round(pontaX + 8), Math.round(pontaY - 12), 4, 4);
                    c.restore();
                }
            }
            if (l.estado === "hit") { c.fillStyle = "rgba(255,255,255,.36)"; c.fillRect(-largura / 2, -altura, largura, altura); }
            c.restore();
            return;
        }
        const andando = l.estado === "walk";
        const golpe = l.estado === "punch" ? 1 : l.estado === "kick" ? 2 : 0;
        const saltando = l.estado === "jump" || l.y > .01;
        const guarda = l.estado === "block";
        const especial = l.estado === "special";
        const hit = l.estado === "hit";
        const idle = Math.sin(t * 2.8) * 2.2;
        const passo = andando ? Math.sin(t * 12) * 19 : idle;
        const paletas: Record<string, {base:string; sombra:string; brilho:string; pele:string; metal:string; tecido:string; aura:string}> = {
            Guerreiro:{base:"#263d52",sombra:"#101b27",brilho:"#d9a83e",pele:"#bd8967",metal:"#b8c5c9",tecido:"#172532",aura:"#f5ad3d"},
            Mago:{base:"#39265e",sombra:"#1a102d",brilho:"#9a6de0",pele:"#d0a27f",metal:"#d9c9f1",tecido:"#21143a",aura:"#9b75ff"},
            Arqueiro:{base:"#31533a",sombra:"#172c20",brilho:"#c0a85c",pele:"#bd8967",metal:"#a8b8a2",tecido:"#233b2a",aura:"#a9d77b"},
            Assassino:{base:"#292a34",sombra:"#111219",brilho:"#a83b45",pele:"#b98570",metal:"#9da8b2",tecido:"#171820",aura:"#e34c5a"},
            Vampiro:{base:"#512235",sombra:"#24101c",brilho:"#d1bdc9",pele:"#d7b4a4",metal:"#c4aab8",tecido:"#321522",aura:"#c54b77"}
        };
        const q = paletas[l.personagem.classe] ?? paletas["Guerreiro"]!;
        type Tinta = string | CanvasGradient | CanvasPattern;
        const grad = (x:number,y:number,x2:number,y2:number,cores:string[]): CanvasGradient => { const g=c.createLinearGradient(x,y,x2,y2); cores.forEach((cor,i)=>g.addColorStop(i/(cores.length-1),cor)); return g; };
        const elipse = (x:number,y:number,rx:number,ry:number,cor:Tinta) => { c.fillStyle=cor;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill(); };
        const linha = (x1:number,y1:number,x2:number,y2:number,largura:number,cor:Tinta) => { c.strokeStyle=cor;c.lineWidth=largura;c.lineCap="round";c.lineJoin="round";c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke(); };
        const placa = (pts:number[][], cor:Tinta, borda:Tinta=q.sombra) => { c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x!,y!):c.moveTo(x!,y!));c.closePath();c.fillStyle=cor;c.fill();c.strokeStyle=borda;c.lineWidth=3;c.stroke(); };
        c.save(); c.translate(w/2, h-20); c.scale(l.facing,1);
        const lev = saltando ? -18 : 0;
        const pernaA = saltando ? -16 : passo;
        const pernaB = saltando ? 13 : -passo;
        // Capa/saia traseira, com movimento independente.
        if (l.personagem.classe === "Vampiro" || l.personagem.classe === "Mago" || l.personagem.classe === "Assassino") {
            c.save(); c.globalAlpha=.96;
            placa([[-22,-285],[-70,-250],[-83,-125],[-38,-91],[8,-125],[28,-270]],grad(-70,-270,30,-100,[q.brilho,q.base,q.sombra]));
            linha(-55,-240,-38,-135,4,"rgba(255,255,255,.22)"); c.restore();
        }
        // Pernas articuladas, com botas, caneleiras e joelheiras.
        const perna=(lado:number, swing:number)=>{
            const quadril=lado*23, joelho=lado*27+swing*.35, tornozelo=lado*31+swing*.6;
            linha(quadril,-174+lev,joelho,-104+lev,29,grad(quadril,-174,joelho,-104,[q.brilho,q.base,q.sombra]));
            linha(quadril,-174+lev,joelho,-104+lev,29,q.sombra);
            linha(quadril,-174+lev,joelho,-104+lev,23,grad(quadril,-174,joelho,-104,[q.base,q.sombra]));
            elipse(joelho,-105+lev,16,17,q.metal); elipse(joelho,-105+lev,10,11,q.brilho);
            linha(joelho,-98+lev,tornozelo,-34+lev,21,grad(joelho,-98,tornozelo,-34,[q.base,q.sombra]));
            linha(joelho,-91+lev,tornozelo,-39+lev,5,q.brilho);
            placa([[tornozelo-16,-40+lev],[tornozelo+12,-40+lev],[tornozelo+27,-22+lev],[tornozelo-24,-17+lev]],grad(0,-40,0,-17,["#4c5053","#16191d"]));
            linha(tornozelo-10,-60+lev,tornozelo+12,-58+lev,5,q.metal);
        };
        perna(-1,pernaA); perna(1,pernaB);
        // Tronco com volumes, peitoral, couro e placas sobrepostas.
        c.fillStyle=grad(-42,-300,45,-160,[q.metal,q.base,q.sombra]);
        c.beginPath();c.moveTo(-38,-302);c.quadraticCurveTo(0,-322,39,-300);c.lineTo(47,-205);c.quadraticCurveTo(0,-178,-47,-205);c.closePath();c.fill();
        c.strokeStyle=q.sombra;c.lineWidth=5;c.stroke();
        placa([[-42,-291],[-8,-304],[0,-278],[-22,-230],[-47,-244]],grad(-45,-300,-8,-230,[q.brilho,q.base]));
        placa([[42,-291],[8,-304],[0,-278],[22,-230],[47,-244]],grad(8,-300,48,-230,[q.metal,q.base]));
        placa([[-28,-236],[0,-252],[28,-236],[24,-194],[-24,-194]],grad(0,-250,0,-190,[q.brilho,q.sombra,q.base]));
        // Faixas, fivelas e textura de armadura.
        c.fillStyle=q.tecido;c.fillRect(-42,-226,84,12);c.fillStyle=q.brilho;c.fillRect(-42,-229,84,5);
        elipse(0,-220,8,8,q.metal);elipse(0,-220,3,3,q.sombra);
        linha(-22,-286,-8,-253,3,"rgba(255,255,255,.25)");linha(22,-286,8,-253,3,"rgba(255,255,255,.18)");
        // Ombreiras.
        elipse(-43,-291,25,19,q.sombra);elipse(-43,-295,22,15,grad(-60,-310,-28,-278,[q.metal,q.base]));
        elipse(43,-291,25,19,q.sombra);elipse(43,-295,22,15,grad(28,-310,60,-278,[q.brilho,q.base]));
        // Braço de trás e braço da frente com poses de combate.
        let ombroX=43, ombroY=-280, cotX=66, cotY=-235, maoX=78, maoY=-208;
        if(guarda){cotX=40;cotY=-320;maoX=13;maoY=-350;}
        if(golpe===1){cotX=78;cotY=-280;maoX=137;maoY=-282;}
        if(golpe===2){cotX=64;cotY=-246;maoX=104;maoY=-215;}
        if(especial){cotX=75;cotY=-300;maoX=126;maoY=-335;}
        if(l.estado==="victory"){cotX=56;cotY=-340;maoX=74;maoY=-390;}
        linha(-40,-282,-64,-245,19,q.sombra);linha(-64,-245,-53,-204,17,q.base);elipse(-53,-204,12,13,q.pele);
        linha(ombroX,ombroY,cotX,cotY,24,q.sombra);linha(ombroX,ombroY,cotX,cotY,18,grad(ombroX,ombroY,cotX,cotY,[q.metal,q.base,q.sombra]));
        elipse(cotX,cotY,13,13,q.brilho);linha(cotX,cotY,maoX,maoY,17,q.base);elipse(maoX,maoY,14,13,q.pele);
        // Luva e dedos estilizados.
        elipse(maoX+4,maoY,13,11,q.sombra);elipse(maoX+5,maoY-2,10,8,q.brilho);
        // Cabeça, pescoço e rosto.
        c.fillStyle=q.pele;c.fillRect(-10,-318,20,27);
        elipse(0,-350,30,36,grad(-20,-380,25,-315,["#f0c8a8",q.pele,"#805442"]));
        // Cabelo/capuz/capacete específico.
        if(l.personagem.classe==="Guerreiro"){
            placa([[-31,-357],[-26,-388],[-8,-401],[20,-394],[32,-367],[15,-374],[0,-366],[-16,-373]],grad(0,-405,0,-360,[q.metal,q.base,q.sombra]));
            linha(-28,-363,28,-363,7,q.brilho); placa([[0,-397],[9,-380],[0,-368],[-9,-380]],q.brilho);
        } else if(l.personagem.classe==="Mago"){
            placa([[-32,-359],[-19,-397],[0,-439],[22,-397],[33,-359],[0,-370]],grad(0,-440,0,-355,[q.brilho,q.base,q.sombra]));
            linha(-23,-365,23,-365,5,q.metal);elipse(0,-386,6,6,"#8feaff");
        } else if(l.personagem.classe==="Arqueiro"){
            placa([[-32,-362],[-25,-389],[0,-400],[27,-385],[32,-360],[0,-370]],grad(0,-402,0,-355,[q.brilho,q.base]));
            linha(-28,-361,28,-361,7,q.sombra);linha(-15,-377,15,-377,3,q.metal);
        } else if(l.personagem.classe==="Assassino"){
            placa([[-34,-352],[-25,-390],[0,-405],[31,-383],[35,-351],[10,-362],[-12,-362]],grad(0,-408,0,-350,[q.metal,q.base,q.sombra]));
            c.fillStyle=q.sombra;c.fillRect(-27,-355,54,13);elipse(12,-351,5,3,"#e54a53");
        } else {
            placa([[-33,-355],[-29,-388],[-7,-402],[22,-392],[34,-354],[14,-365],[-12,-364]],grad(0,-405,0,-350,[q.brilho,q.base,q.sombra]));
            linha(-24,-358,24,-358,5,q.metal);c.fillStyle="#fff";c.beginPath();c.moveTo(-10,-339);c.lineTo(-4,-325);c.lineTo(0,-340);c.fill();
        }
        // Olhos e traços faciais legíveis mesmo em tela cheia.
        elipse(-11,-350,5,2,"#1b1515");elipse(11,-350,5,2,"#1b1515");linha(-15,-358,-7,-360,3,q.sombra);linha(7,-360,15,-358,3,q.sombra);
        // Acessórios icônicos por classe.
        if(l.personagem.classe==="Guerreiro"){
            placa([[-54,-245],[-67,-260],[-62,-273],[-48,-258]],q.brilho);linha(-65,-258,-105,-333,7,q.metal);linha(-105,-333,-112,-344,3,"#f4e9d1");
        }
        if(l.personagem.classe==="Mago"){
            linha(-58,-228,-93,-389,8,q.sombra);linha(-58,-228,-93,-389,4,q.brilho);elipse(-93,-392,15,15,"#8beaff");elipse(-93,-392,7,7,"#fff");
        }
        if(l.personagem.classe==="Arqueiro"){
            c.strokeStyle=q.brilho;c.lineWidth=5;c.beginPath();c.ellipse(-83,-265,23,91,-.15,-1.25,1.25);c.stroke();linha(-91,-350,-75,-180,2,"#e9e0c8");
            linha(-25,-250,-3,-229,5,q.brilho);linha(-3,-229,18,-250,4,q.metal);
        }
        if(l.personagem.classe==="Assassino"){
            linha(80,-208,113,-170,5,q.metal);linha(113,-170,121,-164,2,"#fff");
            placa([[-42,-270],[-78,-235],[-61,-218],[-28,-254]],q.tecido);
        }
        if(l.personagem.classe==="Vampiro"){
            placa([[-42,-287],[-77,-245],[-86,-120],[-44,-145],[-18,-250]],grad(-80,-260,-20,-130,[q.brilho,q.base,q.sombra]));
            linha(-10,-336,-4,-322,3,"#fff");linha(8,-336,4,-322,3,"#fff");
        }
        // Energia e trilhas de movimento por habilidade.
        if(especial){
            const cor=q.aura;c.save();c.globalAlpha=.72;c.shadowBlur=30;c.shadowColor=cor;
            for(let i=0;i<3;i++){c.strokeStyle=cor;c.lineWidth=5-i;c.beginPath();c.arc(105,-320,22+i*12,t*4+i*2,t*4+i*2+Math.PI*1.35);c.stroke();}
            elipse(125,-326,15+Math.sin(t*20)*4,15+Math.sin(t*20)*4,cor);c.restore();
        }
        if(hit){c.fillStyle="rgba(255,255,255,.32)";c.fillRect(-90,-430,250,420);}
        if(guarda){c.save();c.globalAlpha=.45;c.strokeStyle="#80d9ff";c.lineWidth=5;c.beginPath();c.arc(20,-260,75,-1.3,1.3);c.stroke();c.restore();}
        // Acabamento premium: luz de recorte, gravações metálicas e textura fina nos materiais.
        c.save();
        c.globalAlpha = .22;
        c.strokeStyle = "#fff4d2"; c.lineWidth = 1.4;
        for (let i = 0; i < 5; i++) {
            c.beginPath(); c.moveTo(-27 + i * 12, -292); c.lineTo(-18 + i * 10, -250); c.stroke();
        }
        c.globalAlpha = .18; c.strokeStyle = q.brilho; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-24,-205); c.quadraticCurveTo(0,-190,24,-205); c.stroke();
        c.globalAlpha = .32; c.shadowColor = q.aura; c.shadowBlur = especial ? 26 : 8;
        c.strokeStyle = q.aura; c.lineWidth = especial ? 3 : 1.2;
        c.beginPath(); c.moveTo(-34,-298); c.quadraticCurveTo(-48,-270,-35,-245); c.stroke();
        c.restore();
        // Vinheta interna dá volume e separa a silhueta do cenário.
        const sombraVolume = c.createRadialGradient(0,-270,35,0,-250,190);
        sombraVolume.addColorStop(0,"rgba(255,255,255,.08)");
        sombraVolume.addColorStop(1,"rgba(0,0,0,.22)");
        c.fillStyle = sombraVolume; c.fillRect(-105,-440,250,430);
        c.restore();
    };
    const render = (l: LutadorRuntime, agora:number) => {
        // Snap da posição para pixels inteiros: evita jitter/subpixel no pixel art.
        l.elemento.style.left = `${Math.round(l.x * fighters.clientWidth)}px`;
        l.elemento.style.bottom = `${Math.round(Math.max(0, l.y) * fighters.clientHeight)}px`;
        l.elemento.dataset["estado"] = l.estado;
        desenharModelo(l, agora);
    };
    const loop = (agora: number) => {
        const dt = Math.min(.035, (agora - ultimo) / 1000);
                ultimo = agora;
        if (!encerrado) {
            if (agora - ultimoSegundo >= 1000) { tempo = Math.max(0, tempo - 1); timer.textContent = String(tempo).padStart(2, "0"); ultimoSegundo = agora; }
            if (agora >= hitstopAte) {
                const direcao = (teclas.has("d") ? 1 : 0) - (teclas.has("a") ? 1 : 0);
                const noArP1 = p1.y > .012 || p1.vy < -1;
                const acelerar = (3.15 + a.velocidade * .15) * (noArP1 ? .88 : 1);
                const maxVel = (.56 + a.velocidade * .047) * (noArP1 ? 1.22 : 1);
                if (agora >= p1.hitstunAte) p1.vx += direcao * acelerar * dt;
                p1.vx = Math.max(-maxVel, Math.min(maxVel, p1.vx));
                if (p1.bloqueando) p1.vx *= Math.pow(.12, dt);
                if (direcao === 0) p1.vx *= Math.pow(.045, dt);
                p1.x = Math.max(.035, Math.min(.965, p1.x + p1.vx * dt));
                if (!( ["punch", "kick", "special"].includes(p1.estado) )) {
                    p1.facing = p1.x <= p2.x ? 1 : -1;
                }

                const distancia = Math.abs(p2.x - p1.x);
                if (agora > aiProximo && p2.personagem.estaVivo() && agora >= p2.hitstunAte) {
                    const antecipandoAtaque = ["punch", "kick", "special"].includes(p1.estado) && distancia < .25;
                    if ((antecipandoAtaque || (p1.y > .08 && distancia < .22)) && Math.random() < .55) {
                        p2.bloqueando = true; atualizarEstado(p2, "block");
                    } else if (distancia > (b.classe === "Mago" ? .36 : b.classe === "Arqueiro" ? .43 : .20)) {
                        p2.bloqueando = false;
                        const aproximar = b.classe === "Mago" || b.classe === "Arqueiro" ? .18 : b.classe === "Assassino" ? .48 : .34;
                        p2.vx = (p1.x > p2.x ? 1 : -1) * (aproximar + b.velocidade * .025);
                        if (Math.random() < (b.classe === "Assassino" ? .18 : .09) && p2.y <= CHAO + .001) pular(p2);
                    } else if ((b.classe === "Mago" || b.classe === "Arqueiro") && distancia < .18) {
                        p2.bloqueando = false;
                        p2.vx = (p1.x > p2.x ? -1 : 1) * .34;
                    } else {
                        p2.vx *= .4;
                        if (Math.random() < .17) { p2.bloqueando = true; atualizarEstado(p2, "block"); }
                        else {
                            p2.bloqueando = false;
                            const chanceEspecial = ({ Guerreiro: .13, Mago: .30, Arqueiro: .28, Vampiro: .22, Assassino: .24 } as Record<string,number>)[b.classe] ?? .15;
                            const usarEspecial = b.podeUsarHabilidade() && Math.random() < chanceEspecial;
                            const golpe = b.classe === "Arqueiro" || b.classe === "Mago" ? "punch" : Math.random() < .52 ? "kick" : "punch";
                            acertar(p2, p1, usarEspecial ? "special" : golpe);
                        }
                    }
                    aiProximo = agora + 300 + Math.random() * 380;
                }
                if (agora >= p2.hitstunAte) {
                    p2.x = Math.max(.035, Math.min(.965, p2.x + p2.vx * dt));
                    p2.vx *= Math.pow(.16, dt);
                }
                for (const l of [p1, p2]) {
                    if (l.y > CHAO || l.vy < 0) {
                        // Gravidade assimétrica: subida controlável, breve alívio no ápice e
                        // descida mais firme. O limite terminal evita quedas artificialmente rápidas.
                        const tempoNoAr = agora - l.jumpStartedAt;
                        let gravidadeAtual = GRAVIDADE;
                        if (l.vy < 0) {
                            gravidadeAtual = l.jumpHeld && tempoNoAr < 360 ? GRAVIDADE * .52 : GRAVIDADE * .90;
                            if (Math.abs(l.vy) < 125) gravidadeAtual *= .62;
                        } else {
                            gravidadeAtual = GRAVIDADE * 1.24;
                        }
                        l.vy = Math.min(1350, l.vy + gravidadeAtual * dt);
                        const alturaAnterior = l.y;
                        const alturaPx = l.y * Math.max(1, palco.clientHeight);
                        const novaAlturaPx = alturaPx - l.vy * dt;
                        l.y = Math.max(CHAO, novaAlturaPx / Math.max(1, palco.clientHeight));
                        if (alturaAnterior > CHAO && l.y === CHAO) {
                            const velocidadeImpacto = Math.max(0, l.vy);
                            l.landingUntil = agora + 230;
                            l.landingStrength = Math.min(1, Math.max(.28, velocidadeImpacto / 1350));
                            l.lastGroundedAt = agora;
                            l.jumpHeld = false;
                            l.vy = 0;
                            // Um pouso pesado dissipa o impulso horizontal; o assassino recupera-se mais rápido.
                            l.vx *= l.personagem.classe === "Assassino" ? .72 : .48;
                        }
                    } else {
                        l.lastGroundedAt = agora;
                    }
                    // Buffer de salto: pressionar pouco antes do contato inicia o próximo salto no pouso.
                    if (l.y === CHAO && l.jumpBufferUntil > agora && l.personagem.estaVivo()) pular(l);
                    if (agora - l.energiaTick > 1000) {
                        const segundos = Math.floor((agora - l.energiaTick) / 1000);
                        // Ritmo de energia próprio: o Mago canaliza mais rápido; o Guerreiro é mais econômico.
                        const regen = ({ Guerreiro: 1, Mago: 4, Arqueiro: 2, Vampiro: 2, Assassino: 3 } as Record<string,number>)[l.personagem.classe] ?? 2;
                        l.personagem.recuperarEnergia(segundos * regen);
                        l.energiaTick += segundos * 1000;
                    }
                }
                const gapMinimo = DISTANCIA_CORPO;
                // No chão, os corpos têm colisão e não se atravessam. No salto,
                // quando o lutador já ganhou altura suficiente, a colisão lateral
                // é desativada: ele pode cruzar por cima do oponente e aterrissar
                // do outro lado, como em um jogo de luta de plataforma.
                const alturaParaPassarPorCima = .105;
                const p1NoAlto = p1.y > alturaParaPassarPorCima;
                const p2NoAlto = p2.y > alturaParaPassarPorCima;
                const podeAtravessarNoSalto = p1NoAlto || p2NoAlto;
                if (!podeAtravessarNoSalto && Math.abs(p2.x - p1.x) < gapMinimo) {
                    const empurrao = (gapMinimo - Math.abs(p2.x - p1.x)) / 2;
                    const lado = p2.x >= p1.x ? 1 : -1;
                    p1.x = Math.max(.045, Math.min(.955, p1.x - empurrao * lado));
                    p2.x = Math.max(.045, Math.min(.955, p2.x + empurrao * lado));
                }
                if (!( ["punch", "kick", "special"].includes(p2.estado) )) {
                    p2.facing = p2.x <= p1.x ? 1 : -1;
                }
            }
            cameraShake = Math.max(0, cameraShake - dt * 22);
            palco.style.setProperty("--camera-shake", `${cameraShake.toFixed(1)}px`);
            for (const l of [p1, p2]) {
                if (l.y === CHAO && l.vy === 0 && l.estado === "jump") {
                    atualizarEstado(l, l.bloqueando ? "block" : "idle");
                    efeito(l.x, "✦ POUSO ✦", "poeira");
                }
                if (l.estado === "block" && !l.bloqueando) atualizarEstado(l, "idle");
                if (agora > l.fimEstado && ["punch", "kick", "special", "hit"].includes(l.estado)) atualizarEstado(l, l.bloqueando ? "block" : "idle");
                if (l.estado === "idle" && Math.abs(l.vx) > .035) atualizarEstado(l, "walk");
                if (l.estado === "walk" && Math.abs(l.vx) <= .035) atualizarEstado(l, "idle");
                if (l.estado === "dash" && agora > l.fimEstado) atualizarEstado(l, "idle");
                render(l, agora);
            }
            atualizarHud(p1); atualizarHud(p2);
            if (tempo === 0) {
                encerrado = true;
                const vencedor = a.vida >= b.vida ? a : b;
                aviso.textContent = `${vencedor.nome.toUpperCase()} VENCEU POR PONTOS!`;
                aviso.classList.add("vitoria");
            }
        }
        raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // Mantém a sessão visual autocontida; a desmontagem ocorre quando a arena é reconstruída.
    palco.dataset["arcadeActive"] = "true";
    return () => { cancelAnimationFrame(raf); timers.forEach((id) => window.clearTimeout(id)); timers.clear(); window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup); palco.dataset["arcadeActive"] = "false"; palco.style.removeProperty("--camera-shake"); };
}