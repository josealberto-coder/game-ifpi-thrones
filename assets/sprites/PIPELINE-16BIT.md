# Pipeline visual 16-bit do modo Duelo

- Os cinco arquivos `*-sprites.png` são PNGs RGBA com transparência real.
- Cada spritesheet é horizontal e contém seis células uniformes de `384 × 432 px`.
- Ordem dos quadros: idle, walk, ataque primário, chute, defesa/impacto e habilidade especial.
- O renderizador mantém o ponto de ancoragem no centro inferior da célula (bottom-center), alinhando os pés ao mesmo plano do chão.
- O canvas usa `imageSmoothingEnabled = false` e CSS `image-rendering: pixelated` para preservar os pixels ao ampliar.
- A sombra de contato é independente do sprite; efeitos e projéteis são renderizados em camada superior.
- Os ciclos de respiração, passada, salto, golpe e reação complementam os quadros existentes sem substituir os atributos nem as habilidades das classes.

## Classes

- Guerreiro: dourado, vermelho, espada e escudo.
- Mago: azul, barba branca, cajado e cristal ciano.
- Arqueiro: verde e marrom, arco e aljava.
- Vampiro: preto e vermelho, aura rubra e efeitos sombrios.
- Assassino: grafite, máscara, olhos claros e adagas.

Os assets continuam organizados em `assets/sprites/`; a mecânica permanece em `src/ui/duelo-arcade.ts` e as regras de personagem em `src/models/`.

## Revisão técnica aplicada

- Foram criadas versões `*-sprites-polido.png` das cinco folhas, preservando as seis células de cada personagem.
- As versões polidas normalizam a transparência para alfa binário, limitam a paleta por folha a 64 cores sem dithering e acrescentam contorno externo de 1 px em `#0E0A14`.
- A renderização usa `imageSmoothingEnabled = false`, `image-rendering: pixelated` e posicionamento dos lutadores arredondado para pixels inteiros.
- O renderizador acrescenta sombra de contato e VFX específicos: brilho dourado do Guerreiro, partículas ciano/magenta/amarelas do Mago, flecha com rastro do Arqueiro, aura rubra do Vampiro e afterimage/cortes cruzados do Assassino.
- As rampas cromáticas de referência estão documentadas em `PALETAS-16BIT.json`. A arte original continua preservada nos PNGs sem o sufixo `-polido`.

## Mecânica de combate revisada

- Ataques agora possuem antecipação e janela de impacto; o dano não é aplicado no mesmo instante em que a tecla é pressionada.
- Magia e flecha são lançadas antes do impacto e causam dano após o tempo de viagem visual do projétil.
- A defesa reduz o dano recebido e diminui o recuo; golpes conectados ativam hitstop, hitstun, knockback, shake e contagem de combo.
- A IA reage à preparação de golpes e a saltos próximos, alternando aproximação, defesa e ataque.
- O pouso gera poeira e as posições dos lutadores são arredondadas para reduzir jitter de subpixel.
