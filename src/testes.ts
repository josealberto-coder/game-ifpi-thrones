
import {
    Assassino,
    BatalhaEmEquipe,
    Guerreiro,
    Mago,
    type Equipe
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
