
import {
    Assassino,
    BatalhaEmEquipe,
    Chaveamento,
    Guerreiro,
    Mago,
    Torneio,
    type Equipe,
    type Personagem
} from "./index.js";

// Contadores dos resultados.
let aprovados = 0;
let falhas = 0;

/** Verifica se uma condição é verdadeira. */
function verificar(condicao: boolean, mensagem: string): void {
    if (!condicao) {
        throw new Error(mensagem);
    }
}

/** Verifica se uma operação lança uma exceção com a mensagem esperada. */
function verificarErro(operacao: () => void, mensagemEsperada: string): void {
    try {
        operacao();
    } catch (erro) {
        if (
            erro instanceof Error &&
            erro.message.includes(mensagemEsperada)
        ) {
            return;
        }

        throw new Error("A exceção lançada não corresponde ao esperado.");
    }

    throw new Error("Era esperada uma exceção, mas nenhuma foi lançada.");
}

/** Executa um cenário e registra seu resultado. */
function executarTeste(nome: string, teste: () => void): void {
    try {
        teste();
        aprovados++;
        console.log(`✓ APROVADO: ${nome}`);
    } catch (erro) {
        falhas++;
        console.error(`✗ FALHOU: ${nome}`);

        if (erro instanceof Error) {
            console.error(`  Motivo: ${erro.message}`);
        }
    }
}

// --------------------------------------------------
// TESTE 1: Não permitir equipes vazias.
// --------------------------------------------------

executarTeste("Não permite iniciar batalha com equipe vazia", () => {
    const equipeA: Equipe = {
        nome: "Heróis",
        membros: []
    };

    const equipeB: Equipe = {
        nome: "Vilões",
        membros: [new Guerreiro("Aldric")]
    };

    verificarErro(
        () => new BatalhaEmEquipe(equipeA, equipeB),
        "Cada equipe precisa ter pelo menos um personagem."
    );
});

// --------------------------------------------------
// TESTE 2: Não permitir o mesmo personagem duas vezes.
// --------------------------------------------------

executarTeste("Não permite personagem duplicado entre equipes", () => {
    const personagem = new Guerreiro("Aldric");

    const equipeA: Equipe = {
        nome: "Heróis",
        membros: [personagem]
    };

    const equipeB: Equipe = {
        nome: "Vilões",
        membros: [personagem]
    };

    verificarErro(
        () => new BatalhaEmEquipe(equipeA, equipeB),
        "O mesmo personagem não pode aparecer duas vezes."
    );
});

// --------------------------------------------------
// TESTE 3: Não permitir personagens derrotados no início.
// --------------------------------------------------

executarTeste("Não permite iniciar batalha com personagem derrotado", () => {
    const guerreiro = new Guerreiro("Aldric");
    guerreiro.receberDano(1000);

    const equipeA: Equipe = {
        nome: "Heróis",
        membros: [guerreiro]
    };

    const equipeB: Equipe = {
        nome: "Vilões",
        membros: [new Mago("Elara")]
    };

    verificarErro(
        () => new BatalhaEmEquipe(equipeA, equipeB),
        "Todos os personagens precisam estar vivos para começar."
    );
});

// --------------------------------------------------
// TESTE 4: Não permitir atacar um aliado.
// --------------------------------------------------

executarTeste("Não permite atacar personagem da própria equipe", () => {
    const atacante = new Guerreiro("Aldric");
    const aliado = new Guerreiro("Borin");
    const inimigo = new Guerreiro("Elara");

    const equipeA: Equipe = {
        nome: "Heróis",
        membros: [atacante, aliado]
    };

    const equipeB: Equipe = {
        nome: "Vilões",
        membros: [inimigo]
    };

    const batalha = new BatalhaEmEquipe(equipeA, equipeB);

    // Com velocidades iguais, a equipe A começa primeiro.
    verificar(
        batalha.vezDe === atacante,
        "Aldric deveria ser o primeiro a jogar."
    );

    // Tenta atacar um aliado.
    verificarErro(
        () => batalha.jogar("ataque", aliado),
        "não é um alvo válido"
    );

    // A ação inválida não deve ser registrada.
    verificar(
        batalha.registro.length === 0,
        "Uma ação inválida não deveria ser registrada."
    );
});

// --------------------------------------------------
// TESTE 5: Declarar corretamente a equipe vencedora.
// --------------------------------------------------

executarTeste("Declara vencedora a equipe que derrota todos os inimigos", () => {
    // O valor 0.99 impede o crítico do Assassino.
    const assassino = new Assassino("Nyx", () => 0.99);
    const guerreiro = new Guerreiro("Aldric");

    // Deixa o Guerreiro com apenas 1 ponto de vida.
    guerreiro.receberDano(145);

    const equipeA: Equipe = {
        nome: "Vilões",
        membros: [assassino]
    };

    const equipeB: Equipe = {
        nome: "Heróis",
        membros: [guerreiro]
    };

    const batalha = new BatalhaEmEquipe(equipeA, equipeB);

    // O Assassino é mais rápido e ataca primeiro.
    batalha.jogar("ataque", guerreiro);

    verificar(
        batalha.terminou,
        "A batalha deveria terminar após a derrota do último inimigo."
    );

    verificar(
        !guerreiro.estaVivo(),
        "O Guerreiro deveria estar derrotado."
    );

    verificar(
        batalha.equipeVencedora === equipeA,
        "A equipe dos Vilões deveria ser a vencedora."
    );
});

// --------------------------------------------------
// TESTE 9: A chave monta os pares na ordem recebida.
// --------------------------------------------------

executarTeste("A chave enfrenta 1º x 2º, 3º x 4º", () => {
    const chave = new Chaveamento(["a", "b", "c", "d"]);

    verificar(
        chave.confrontoAtual?.a === "a" && chave.confrontoAtual?.b === "b",
        "O primeiro confronto deveria ser entre o primeiro e o segundo da chave."
    );

    chave.registrar("a");

    verificar(
        chave.confrontoAtual?.a === "c" && chave.confrontoAtual?.b === "d",
        "O segundo confronto deveria ser entre o terceiro e o quarto da chave."
    );
});

// --------------------------------------------------
// TESTE 10: Com número ímpar, o último folga e abre a rodada seguinte.
// --------------------------------------------------

executarTeste("Com número ímpar o último folga e abre a rodada seguinte", () => {
    const chave = new Chaveamento(["a", "b", "c", "d", "e"]);

    verificar(
        chave.folgaDaRodada === "e",
        "O último da chave deveria folgar na primeira rodada."
    );

    chave.registrar("a");
    chave.registrar("c");

    verificar(
        chave.rodada === 2,
        "Depois das duas partidas deveria começar a segunda rodada."
    );

    verificar(
        chave.confrontoAtual?.a === "e" && chave.confrontoAtual?.b === "a",
        "Quem folgou deveria abrir a rodada seguinte, para não folgar de novo."
    );

    verificar(
        chave.folgaDaRodada === "c",
        "Com três competidores, quem folga é o último da nova rodada."
    );
});

// --------------------------------------------------
// TESTE 11: A chave aponta o campeão e fecha os confrontos.
// --------------------------------------------------

executarTeste("A chave termina com um campeão", () => {
    const chave = new Chaveamento(["a", "b", "c", "d"]);
    chave.registrar("a");
    chave.registrar("d");
    chave.registrar("d");

    verificar(
        chave.terminou && chave.campeao === "d",
        "O vencedor da final deveria ser o campeão."
    );

    verificar(
        chave.confrontoAtual === null,
        "Depois do campeão não deveria sobrar confronto."
    );

    verificarErro(
        () => chave.registrar("a"),
        "O torneio já terminou."
    );
});

// --------------------------------------------------
// TESTE 12: A chave recusa participantes inválidos e vencedores de fora.
// --------------------------------------------------

executarTeste("A chave recusa participante repetido, chave pequena e vencedor de fora", () => {
    verificarErro(
        () => new Chaveamento(["a"]),
        "O torneio precisa de pelo menos dois participantes."
    );

    verificarErro(
        () => new Chaveamento(["a", "a"]),
        "O mesmo participante não pode entrar duas vezes no torneio."
    );

    verificarErro(
        () => new Chaveamento(["a", "b", "c", "d"]).registrar("c"),
        "O vencedor precisa ser um dos dois competidores do confronto."
    );
});

// --------------------------------------------------
// TESTE 13: O sorteio embaralha a chave sem perder ninguém.
// --------------------------------------------------

executarTeste("O sorteio embaralha a chave e mantém todos os participantes", () => {
    const participantes = ["a", "b", "c", "d"];
    // Gerador fixo: o sorteio fica previsível, como manda a GeradorAleatorio.
    const chave = new Chaveamento(participantes, { sortear: true, aleatorio: () => 0 });

    verificar(
        chave.participantes.join("") !== participantes.join(""),
        "Com este gerador a ordem da chave deveria mudar."
    );

    verificar(
        [...chave.participantes].sort().join("") === [...participantes].sort().join(""),
        "O sorteio não pode perder nem repetir participantes."
    );
});

// --------------------------------------------------
// TESTE 14: A estrutura da chave prevê todas as rodadas.
// --------------------------------------------------

executarTeste("A estrutura da chave prevê as rodadas e os confrontos futuros", () => {
    const chave = new Chaveamento(["a", "b", "c", "d", "e"]);

    verificar(
        chave.totalDeRodadas === 3 && chave.estrutura.length === 3,
        "Cinco participantes deveriam render três rodadas."
    );

    const ultima = chave.estrutura.at(-1)!;

    verificar(
        ultima.nome === "Final" && ultima.confrontos.length === 1,
        "A última rodada deveria ser a final, com um confronto."
    );

    verificar(
        ultima.confrontos[0]?.a === null && ultima.confrontos[0]?.b === null,
        "Os confrontos das rodadas futuras ainda não têm competidores definidos."
    );

    verificar(
        chave.estrutura[0]?.temFolga === true,
        "A primeira rodada, com cinco competidores, deveria ter folga."
    );
});

// --------------------------------------------------
// TESTE 15: No torneio por turnos a vida volta ao máximo antes de cada partida.
// --------------------------------------------------

executarTeste("O torneio recupera a vida antes de cada partida", () => {
    const participantes = [
        new Guerreiro("Aldric"),
        new Mago("Elara"),
        new Assassino("Nyx"),
        new Guerreiro("Bran")
    ];

    const torneio = new Torneio(participantes);

    const primeira = torneio.partidaAtual!;
    while (!primeira.terminou) {
        primeira.jogarAutomatico();
    }
    const classificado = primeira.vencedor!;

    verificar(
        classificado.vida < classificado.vidaMaxima,
        "Quem venceu a partida deveria sair dela machucado."
    );

    // Termina a outra partida da primeira rodada para chegar à segunda.
    const segunda = torneio.avancar()!;
    while (!segunda.terminou) {
        segunda.jogarAutomatico();
    }
    torneio.avancar();

    verificar(
        torneio.rodada === 2,
        "Depois das duas partidas o torneio deveria estar na segunda rodada."
    );

    verificar(
        classificado.vida === classificado.vidaMaxima,
        "Antes da partida seguinte a vida do classificado deveria voltar ao máximo."
    );
});

// --------------------------------------------------
// TESTE 16: O torneio inteiro no automático devolve um campeão.
// --------------------------------------------------

executarTeste("O torneio no automático devolve um campeão da lista", () => {
    const participantes: Personagem[] = [
        new Guerreiro("Aldric"),
        new Mago("Elara"),
        new Assassino("Nyx"),
        new Guerreiro("Bran"),
        new Mago("Lira")
    ];

    const torneio = new Torneio(participantes);
    const campeao = torneio.jogarAutomatico();

    verificar(
        participantes.includes(campeao) && campeao.estaVivo(),
        "O campeão deveria ser um dos participantes, e estar vivo."
    );

    verificar(
        torneio.partidas.length === participantes.length - 1,
        "Um torneio eliminatório precisa de uma partida a menos que o número de participantes."
    );

    verificar(
        torneio.partidaAtual === null && torneio.terminou,
        "Com o campeão decidido o torneio deveria estar encerrado."
    );
});

// --------------------------------------------------
// RESUMO FINAL
// --------------------------------------------------

console.log("\n========== RESULTADO DOS TESTES ==========");
console.log(`Aprovados: ${aprovados}`);
console.log(`Falhas: ${falhas}`);
console.log("==========================================");

if (falhas > 0) {
    throw new Error("Existem testes que falharam.");
}

console.log("\nTodos os testes foram executados com sucesso!");
