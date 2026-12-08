# game-ifpi-thrones

O Grande Torneio dos Tronos, no Reino de IFPI: combatentes de várias classes disputam o Trono do Conhecimento em duelos, batalhas de equipe e torneios.

## Execução

```bash
npm install
npm run build        # compila src/ para dist/
npm run serve        # abre o jogo em um servidor local (abra o endereço mostrado)
```

A pasta `dist/` já vem compilada no pacote: para só jogar, basta servir a pasta. Depois de mexer em
qualquer arquivo de `src/`, rode `npm run build` de novo, senão a página continua com o código antigo.

O jogo carrega módulos ES, então precisa ser aberto por um servidor (não funciona com duplo clique no `index.html`).

Para testar a mecânica sem a interface:

```bash
npm run teste:equipe
npm run teste:torneio
```

## Estrutura

```
index.html, styles.css   interface web (todas as telas na mesma página)
assets/                  arte da tela inicial e retratos das classes
src/index.ts             ponto de entrada da mecânica
src/models/              Jogador, habilidades, Elenco e as classes de personagens
src/turno.ts             uma ação (ataque ou habilidade)
src/batalha.ts           duelo 1x1
src/batalha_equipe.ts    batalha entre equipes
src/chaveamento.ts       as chaves do torneio (pares, folgas, rodadas e campeão)
src/torneio.ts           torneio eliminatório por turnos (chaveamento + Batalha)
src/erros.ts             exceções personalizadas
src/ui/                  telas e eventos (não têm regras de batalha)
src/ui/campeonato.ts     o torneio da interface: chave, motor de combate e histórico
src/ui/torneio.ts        tela do torneio: chaveamento, confronto, campeão e estatísticas
src/main.ts              liga a interface à mecânica
```

A interface só chama as classes da mecânica (`Batalha`, `BatalhaEmEquipe`, `Chaveamento`, `Torneio`, `Luta`, `Elenco`) e mostra o `message` dos erros lançados.

## Modo Torneio

Os combatentes marcados como participantes disputam chaves eliminatórias 1x1 até sobrar um campeão.
A tela **Torneio** é o centro do modo: mostra o chaveamento completo, o cartaz do próximo confronto,
o histórico das partidas e as estatísticas de cada competidor.

Por padrão cada partida é uma **luta em tempo real**, com o mesmo motor, os mesmos controles e as
mesmas regras do Duelo Mortal: melhor de 3 rodadas, pulo, agachamento, bloqueio, golpes alto/baixo,
anti-aéreo, aéreo, habilidade com energia e finalização.

Na tela **Modos** se escolhe:

- **Como as partidas são jogadas:** *arcade em tempo real* (padrão) ou *por turnos* (ataque,
  habilidade e turno automático, como no duelo clássico).
- **Quem joga** e **dificuldade do computador**, iguais às do Duelo Mortal: *você contra o
  computador*, *jogador 1 contra jogador 2* (duas pessoas revezam os controles na chave inteira) ou
  *computador contra computador*, para assistir.
- **Seu combatente** (quando você joga contra o computador): quem fica no seu teclado. Ele entra
  sempre pela esquerda, e as partidas em que ele não está são disputadas entre computadores.
- **Chaves:** *sorteio aleatório* (padrão) ou a *ordem da lista*.

Em cada confronto dá para **lutar**, **simular esta partida** ou **simular o torneio** inteiro.
Quando o confronto da vez é entre computadores, aparece **simular até a sua luta**, que resolve as
outras partidas e para quando chega a sua vez.
Quando a partida termina, o resultado vai para a chave e o botão volta para a tela do torneio.

Controles da luta: `A`/`D` andar, `W` pular, `S` agachar, `Shift` bloquear, `F` golpe, `G` golpe
forte, `H` habilidade (e `←`/`→`, `,`, `.`, `/` para o jogador 2). Em tela de toque, os botões da
arena. A lista completa aparece embaixo da arena, com os golpes pelo nome de cada classe.

Regras da chave: os pares seguem a ordem da chave (1º x 2º, 3º x 4º...); com número ímpar de
competidores o último folga e abre a rodada seguinte, para não folgar duas vezes; e cada partida
começa com vida e energia cheias.

Para testar a mecânica do torneio sem interface, `npm run teste:torneio` roda o torneio por turnos e
depois um torneio de chave sorteada resolvido no motor arcade. Os testes de `npm test` cobrem a
montagem das chaves, as folgas, o sorteio, os erros e a recuperação de vida entre as partidas.

## Publicação

O fluxo `.github/workflows/pages.yml` compila o projeto e publica no GitHub Pages a cada push na `main`.
No repositório, em Settings > Pages, escolha "GitHub Actions" como fonte.


## Duelo arcade em tempo real

O modo Duelo agora funciona em tempo real, com movimentação lateral, salto, soco, chute, defesa e habilidade especial. O primeiro lutador é controlado pelo jogador e o segundo possui comportamento automático de aproximação, defesa e ataque. Os atributos e as habilidades continuam vindo das classes originais dos personagens.

### Controles do Duelo

- **A / D:** mover para a esquerda e direita
- **W:** pular
- **S:** defender (segure)
- **J:** soco
- **K:** chute
- **L:** habilidade especial

Em dispositivos com tela sensível ao toque, use os botões exibidos na parte inferior da arena.

## Atualização do modo Duelo — mecânica e apresentação 16-bit

O modo Duelo recebeu melhorias de movimentação e feedback de combate:

- aceleração e desaceleração com inércia, limite de velocidade e colisão entre lutadores;
- salto com gravidade, dash por `Shift` ou toque duplo em `A`/`D`;
- defesa com redução de dano, hitstun, knockback, hitstop e tremor de câmera;
- combos por acertos consecutivos e regeneração gradual de energia durante a luta;
- habilidades especiais com alcance visual e efeitos específicos para Mago, Arqueiro, Vampiro, Assassino e Guerreiro;
- projéteis visuais para Bola de Fogo e Flecha Precisa;
- renderização pixel-perfect dos sprites RGBA com pivô bottom-center, sombras de contato e ciclos de movimento;
- controles por teclado e botões de toque.

Controles: `A/D` ou setas para mover, `W`/seta para cima para pular, `S`/seta para baixo para defender, `J` soco, `K` chute, `L` especial e `Shift` (ou toque duplo para os lados) para dash.

A regeneração de energia no modo Duelo é específica por classe: Guerreiro 1, Mago 4, Arqueiro 2, Vampiro 2 e Assassino 3 pontos por segundo, sempre limitada ao máximo original. Mago e Arqueiro podem acertar ataques básicos à distância; seus chutes continuam corpo a corpo. A IA também ajusta distância, aproximação e frequência de habilidades de acordo com a classe. Os valores-base de vida, ataque, defesa, velocidade, dano das habilidades e custos continuam definidos pelas classes originais.

### Identidade de combate por classe

- **Guerreiro:** investidas curtas e arcos de corte dourados, com foco em pressão corpo a corpo.
- **Mago:** ataques mágicos à distância, partículas arcanas e maior regeneração de energia.
- **Arqueiro:** flechas básicas e especiais à distância, com preferência por manter espaço do adversário.
- **Vampiro:** efeitos rubros e ataques de roubo de vida, com pressão em combates prolongados.
- **Assassino:** dash mais agressivo, rastros sombrios e maior mobilidade para surpreender o oponente.
