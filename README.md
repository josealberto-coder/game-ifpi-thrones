# O Grande Torneio dos Tronos — Reino de IFPI

Jogo de combate desenvolvido em TypeScript, no qual personagens de diferentes classes disputam o Trono do Conhecimento. A aplicação reúne duelos individuais, batalhas em equipe e um modo Torneio com chave eliminatória e partidas em tempo real.

## 1. Identificação

**Nome do jogo:** O Grande Torneio dos Tronos — Reino de IFPI

**Repositório oficial:** https://github.com/josealberto-coder/game-ifpi-thrones

| Integrante | GitHub | Responsabilidade principal |
|---|---|---|
| Vinícius Lucena | [@v95240918-sudo](https://github.com/v95240918-sudo) | Arquitetura e modelagem orientada a objetos |
| Natanael | [@natanael1087-debug](https://github.com/natanael1087-debug) | Mecânicas de personagens e combate |
| José Alberto | [@josealberto-coder](https://github.com/josealberto-coder) | Interface web e identidade visual |

## 2. Descrição

O Grande Torneio dos Tronos é um jogo de luta com temática própria do IFPI. O jogador escolhe combatentes de classes distintas e participa de confrontos individuais, batalhas entre equipes ou de um torneio eliminatório.

O projeto foi desenvolvido em TypeScript, utilizando princípios de programação orientada a objetos. A aplicação mantém a separação entre a mecânica do jogo, localizada em `src/`, e os componentes de interface, organizados em `src/ui/`.

## 3. Funcionalidades

### 3.1. Personagens e classes

O jogo possui cinco classes jogáveis, cada uma com atributos e habilidades próprios:

- **Guerreiro:** maior resistência e foco no combate corpo a corpo.
- **Mago:** utiliza habilidades mágicas e possui regeneração de energia elevada.
- **Arqueiro:** utiliza ataques à distância e procura manter espaço do adversário.
- **Vampiro:** possui mecânicas de roubo de vida e pressão em combates prolongados.
- **Assassino:** prioriza mobilidade, dash e ataques rápidos.

### 3.2. Modos de jogo

- **Duelo Mortal:** combate individual em melhor de três rodadas, com controles para dois jogadores ou combate contra o computador.
- **Duelo Arcade:** combate em tempo real com movimentação, ataques, defesa, habilidades especiais, combos e efeitos de impacto.
- **Batalha em equipe:** confronto entre duas equipes, com gerenciamento de participantes e regras próprias.
- **Torneio:** chave eliminatória com rodadas, confrontos, folgas, progressão dos vencedores, histórico de partidas e apresentação do campeão.

### 3.3. Modo Torneio

A tela do Torneio apresenta o chaveamento visual, os confrontos de cada rodada, os participantes que recebem folga, o cartaz do próximo confronto, o histórico das partidas e a tela de campeão.

As partidas do chaveamento podem ser disputadas em tempo real, utilizando o motor de luta e os controles do Duelo Mortal. O modo também possui opções para definir quem joga, a dificuldade do computador e qual combatente será controlado pelo jogador.

É possível disputar o confronto atual ou utilizar as opções de simulação de partidas e torneio.

### 3.4. Controles do combate

Os controles variam conforme o modo de luta selecionado. Entre as ações disponíveis estão:

- Movimentação para esquerda e direita.
- Pulo.
- Agachamento e defesa.
- Ataques físicos.
- Habilidades especiais.
- Dash e movimentação rápida.

No Duelo Mortal, os jogadores utilizam os comandos de teclado apresentados na interface da arena. No Duelo Arcade, são utilizados comandos específicos para movimentação e ações de combate.

### 3.5. Mecânicas do Duelo Arcade

O modo arcade inclui:

- Aceleração e desaceleração com inércia.
- Limite de velocidade.
- Colisão entre lutadores.
- Salto com gravidade.
- Dash.
- Defesa com redução de dano.
- Hitstun e knockback.
- Hitstop e tremor de câmera.
- Sistema de combos.
- Regeneração gradual de energia.
- Efeitos visuais e projéteis para habilidades específicas.
- Renderização pixel-perfect dos sprites.

A regeneração de energia no Duelo Arcade varia conforme a classe:

| Classe | Regeneração por segundo |
|---|---:|
| Guerreiro | 1 |
| Mago | 4 |
| Arqueiro | 2 |
| Vampiro | 2 |
| Assassino | 3 |

## 4. Diferenciais criativos

- Universo temático inspirado no ambiente acadêmico do IFPI.
- Cinco classes com atributos, estilos de combate e habilidades diferentes.
- Combinação de duelos, batalhas em equipe e torneio eliminatório.
- Torneio com chaveamento visual, folgas, histórico e campeão.
- Partidas do torneio integradas ao combate em tempo real.
- Combate arcade com movimentação baseada em física simplificada e feedback visual de impacto.
- Identidade visual inspirada em jogos clássicos de luta arcade.
- Personagens com características visuais individuais e sprites de combate.
- Arquitetura organizada em camadas, separando mecânica e interface.

## 5. Contribuições

| Integrante | Responsabilidade | Principais contribuições |
|---|---|---|
| Vinícius Lucena | Arquitetura | Modelagem das classes, hierarquia de herança, encapsulamento, polimorfismo, sobrescrita e organização do código. |
| Natanael | Mecânicas | Personagens, habilidades especiais, atributos, balanceamento e regras de combate. |
| José Alberto | Interface e identidade visual | HTML/CSS, telas, componentes visuais, interação com o jogador, aprimoramento visual dos personagens e identidade arcade. |
| Todos | Qualidade e integração | Exceções personalizadas, testes automatizados, integração das funcionalidades, validação e correções. |

## 6. Utilização de Inteligência Artificial

As ferramentas de inteligência artificial foram utilizadas como apoio incremental durante o desenvolvimento. As sugestões foram analisadas e adaptadas ao código existente. A equipe permaneceu responsável pela compreensão, integração e validação das alterações.

### 6.1. Vinícius Lucena — Arquitetura e organização do código

**Exemplo 1 — Análise da arquitetura orientada a objetos**

**Objetivo:** compreender e organizar a arquitetura do projeto, identificando responsabilidades das classes, atributos, métodos, herança, encapsulamento, polimorfismo e dependências entre os componentes.

**Prompt utilizado:**

> Analise a estrutura existente do projeto de jogo em TypeScript. Identifique as classes, seus atributos e métodos, as relações de herança e composição, e como os princípios de orientação a objetos — encapsulamento, herança e polimorfismo — estão sendo aplicados. Explique as responsabilidades de cada parte e a relação entre a mecânica e a interface. Considere a estrutura atual do projeto e não proponha uma reescrita desnecessária.

**Resultado e validação:** a IA foi utilizada como apoio para compreender a arquitetura e orientar a organização das responsabilidades. As sugestões foram confrontadas com os arquivos existentes e com a estrutura implementada.

**Exemplo 2 — Evolução controlada da arquitetura**

**Objetivo:** orientar alterações graduais, evitando mudanças amplas que pudessem comprometer dependências e responsabilidades já estabelecidas.

**Prompt utilizado:**

> Vamos evoluir a arquitetura do projeto de forma incremental, alterando um arquivo por vez. Comece por `src/ui/arena.ts`. Antes de propor mudanças, considere as responsabilidades do arquivo e suas dependências com os demais módulos. Preserve o padrão do projeto, explique o que será alterado e apresente o conteúdo completo do arquivo quando houver modificação. Não altere arquivos não solicitados sem justificar a necessidade.

**Resultado e validação:** a IA apoiou a análise e a evolução incremental dos arquivos. As alterações foram integradas ao projeto e a compilação foi verificada com `npm run build`, concluída sem erros.

### 6.2. Natanael — Mecânicas e modo Torneio

**Exemplo 1 — Implementação da interface do modo Torneio**

**Objetivo:** criar a interface visual do modo Torneio utilizando a classe `Torneio` já existente e respeitando a separação entre mecânica e interface.

**Prompt utilizado:**

> No projeto em anexo, implemente o modo torneio. Ele já tem a classe Torneio, mas não tem interface: crie uma tela com o chaveamento visual (rodadas, confrontos, quem folga), cartaz de confronto, tela de campeão e histórico das partidas. Mantenha o padrão do projeto: mecânica em src/, interface em src/ui/, nomes em português e testes em npm test.

**Resultado e validação:** a solicitação orientou a implementação da tela do torneio e dos elementos de acompanhamento da competição, incluindo chaveamento, confrontos, folgas, apresentação do confronto, campeão e histórico. Após a implementação, Natanael informou que executou `npm test` para validar o projeto.

**Exemplo 2 — Partidas do torneio em tempo real**

**Objetivo:** integrar o combate em tempo real às partidas do chaveamento, reutilizando a experiência de jogo do Duelo Mortal.

**Prompt utilizado:**

> No modo torneio as partidas estão sendo jogadas por turnos e ficou sem jogabilidade. Faça cada partida da chave ser uma luta em tempo real, igual ao modo Duelo Mortal, com os mesmos controles e com as opções "quem joga", "dificuldade" e qual combatente eu controlo.

**Resultado e validação:** a solicitação orientou a integração das lutas em tempo real ao fluxo do torneio e a manutenção das opções de configuração de jogador, dificuldade e combatente controlado. Após a implementação, Natanael informou que executou `npm test`.

### 6.3. José Alberto — Interface e identidade visual

**Exemplo 1 — Aprimoramento visual dos personagens**

**Objetivo:** reformular visualmente os cinco personagens, aprimorando os sprites da tela de seleção e das animações de combate, mantendo a identidade individual de cada classe.

**Prompt utilizado:**

> Use este documento como instrução para reformular visualmente os personagens do jogo, tomando a imagem de referência como padrão obrigatório.
>
> **Personagens:**
>
> **Guerreiro:** armadura dourada com aparência metálica, capacete dourado com visor escuro e crista vermelha, espada prateada com reflexos metálicos, escudo detalhado, capa vermelha e iluminação e sombreamento na armadura.
>
> **Mago:** capuz azul, longa barba branca, vestimenta azul com diferentes tonalidades, cajado de madeira com cristal mágico azul brilhante e partículas mágicas ao redor.
>
> **Arqueiro:** capuz e roupas verdes detalhadas, cinto marrom, botas e proteções de couro, arco de madeira e aljava com flechas nas costas, mantendo a expressão facial semelhante à referência.
>
> **Vampiro:** pele extremamente pálida, cabelos escuros, olhos vermelhos brilhantes, capa preta com interior vermelho e gola alta e pontiaguda, roupa preta com detalhes dourados e cálice na mão.
>
> **Assassino:** capuz preto, rosto completamente sombreado, olhos azulados brilhantes, lenço cobrindo parte do rosto, vestimentas pretas e cinzas, cintos, proteções e duas lâminas curvas.
>
> **Qualidade visual:** Pixel Art de alta qualidade, contornos definidos, sombreamento detalhado, iluminação dinâmica, reflexos metálicos, texturas nas roupas e armaduras, detalhes anatômicos e proporções consistentes.
>
> **Tela de seleção:** preservar os cinco personagens lado a lado, cenário de castelo medieval ao fundo com tochas acesas, bandeiras vermelhas com símbolos dourados e nomes dos personagens em placas na parte inferior.
>
> **Animações de combate:** aprimorar os sprites utilizados durante as batalhas, mantendo as características visuais da tela de seleção. Preservar aparência, cores, equipamentos, vestimentas, proporções corporais e formato das armas em idle, caminhada, corrida, salto, ataque, defesa e recebimento de dano.
>
> **Regras de implementação:** analisar a estrutura do projeto antes de alterar os arquivos, preservar a arquitetura original, não remover funcionalidades, não alterar desnecessariamente os sistemas de combate e controles, não quebrar animações, preservar nomes, caminhos e referências dos arquivos e manter a compatibilidade entre sprites e sistema de animação. Utilizar transparência quando necessário e ajustar tamanho, posicionamento e enquadramento.
>
> **Resultado esperado:** obter um resultado visualmente próximo da imagem de referência, com personagens detalhados e acabamento profissional, tratando a fidelidade visual como prioridade.

**Resultado e validação:** o prompt orientou o aprimoramento artístico dos cinco personagens, da tela de seleção e dos sprites utilizados nas animações de combate, estabelecendo requisitos de fidelidade visual e preservação da arquitetura e dos sistemas existentes.

**Exemplo 2 — Identidade visual arcade**

**Objetivo:** aprimorar a apresentação visual do jogo, adotando uma estética de jogos de luta arcade.

**Prompt utilizado:**

> Adicione no visual do meu jogo uma aparencia arcade, estilo o jogo mortal kombat

**Resultado e validação:** a IA foi utilizada como apoio para orientar a evolução estética da interface e da apresentação visual do jogo, buscando uma identidade inspirada nos jogos clássicos de luta arcade. A validação deve considerar a integração visual com os personagens, cenários e elementos existentes.

## 7. Execução

### 7.1. Requisitos

- Node.js instalado.
- npm instalado.
- Navegador moderno.

### 7.2. Instalação e execução

Na pasta raiz do projeto, execute:

```bash
npm install
npm run build
npm run serve
```

Depois, abra no navegador o endereço local informado pelo comando `npm run serve`.

Como a aplicação utiliza módulos ES, não abra o `index.html` diretamente por duplo clique. Utilize um servidor HTTP.

A pasta `dist/` contém os arquivos JavaScript gerados pela compilação. Sempre que houver alterações nos arquivos de `src/`, execute novamente `npm run build` antes de testar a aplicação.

### 7.3. Testes automatizados

Para executar a suíte principal:

```bash
npm test
```

Testes específicos disponíveis:

```bash
npm run teste:equipe
npm run teste:torneio
```

### 7.4. Organização do código

```text
index.html, styles.css       Estrutura e estilos da aplicação
assets/                      Imagens e recursos visuais
src/index.ts                 Ponto de entrada/exportações da mecânica
src/models/                  Jogador, Elenco, habilidades e personagens
src/turno.ts                 Ações do combate por turnos
src/batalha.ts               Duelo 1x1 por turnos
src/batalha_equipe.ts        Batalha entre equipes
src/chaveamento.ts           Rodadas, confrontos, folgas e progressão da chave
src/torneio.ts               Coordenação do torneio
src/luta.ts                  Motor de luta em tempo real
src/luta_*.ts                Componentes auxiliares da mecânica de luta
src/erros.ts                 Exceções personalizadas
src/ui/                      Telas, controles, eventos e apresentação
src/ui/torneio.ts            Interface do chaveamento e do torneio
src/ui/campeonato.ts         Integração do torneio com o motor de combate
src/main.ts                  Inicialização e integração da aplicação
```

## 8. Publicação

O projeto possui configuração para publicação pelo GitHub Pages por meio do workflow `.github/workflows/pages.yml`.

**Repositório oficial:**

https://github.com/josealberto-coder/game-ifpi-thrones

**Aplicação publicada:**

Adicionar aqui a URL efetiva do GitHub Pages após a publicação e a confirmação do endereço em *Settings → Pages*.

## Diagrama de classes

O diagrama abaixo representa uma visão geral das principais classes e relações da mecânica do jogo.

```mermaid
classDiagram
    class Jogador {
        <<abstract>>
        +nome
        +vida
        +energia
        +atacar(alvo) number
        +receberDano(valor) number
        +estaVivo() boolean
        +recuperarVida(valor) void
        +gastarEnergia(valor) boolean
        +recuperarEnergia(valor) void
    }

    class ComHabilidade {
        <<interface>>
        +podeUsarHabilidade() boolean
        +usarHabilidade(alvo) number
    }

    class Guerreiro
    class Mago
    class Arqueiro
    class Vampiro
    class Assassino

    class Elenco {
        +recrutar(id,nome,classe) Personagem
        +obter(id) Personagem
        +renovar(id) Personagem
    }

    class Batalha {
        +jogar(tipo) ResultadoTurno
        +jogarAutomatico() ResultadoTurno
    }

    class BatalhaEmEquipe {
        +equipeDe(personagem) Equipe
        +jogar(tipo,alvo) ResultadoTurno
        +jogarAutomatico() ResultadoTurno
    }

    class Chaveamento {
        +registrar(vencedor) Confronto
    }

    class Torneio {
        +avancar() Batalha
        +jogarAutomatico(limiteDeTurnosPorPartida) Personagem
    }

    class Luta {
        +passo(entradas) void
    }

    Jogador <|-- Guerreiro
    Jogador <|-- Mago
    Jogador <|-- Arqueiro
    Jogador <|-- Vampiro
    Jogador <|-- Assassino

    ComHabilidade <|.. Guerreiro
    ComHabilidade <|.. Mago
    ComHabilidade <|.. Arqueiro
    ComHabilidade <|.. Vampiro
    ComHabilidade <|.. Assassino

    Elenco ..> Jogador : cria e administra
    Batalha --> Jogador : utiliza personagens
    BatalhaEmEquipe --> Jogador : utiliza personagens
    Torneio --> Chaveamento : organiza confrontos
    Torneio --> Batalha : partidas por turnos
    Luta --> Jogador : controla combatentes em tempo real
```

