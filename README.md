# Fireworked

Simulador de fogos de artifício em TypeScript e Canvas 2D, sem dependências em runtime. A ideia é reproduzir a dinâmica real de uma queima, em metros e segundos, em vez de só desenhar partículas bonitas.

## Como a física funciona

- **Subida do casco.** Arrasto quadrático e gravidade. A velocidade de saída é calculada para que o ápice caia na altitude pedida, e a espoleta estoura perto desse ponto. Um casco de 6" sobe uns 130 m em cerca de 5 s.
- **Estrelas.** Cada estrela segue `a = g - k·|v|·v`, em 3D. A velocidade inicial é resolvida a partir de `r(t) = ln(1 + k·v0·t) / k`, para que a esfera atinja o raio certo ao fim de 1,25 s. Depois as estrelas ficam penduradas e caem pela velocidade terminal.
- **Calibre.** A altitude do estouro cresce com o calibre (22 m por polegada) e o raio da esfera também (7,5 m por polegada). Tocar mais alto na tela dispara um calibre maior.
- **Câmera.** Pinhole, a 350 m dos tubos, com perspectiva real. Bombas mais distantes ficam menores.
- **Cor e queima.** Cada estrela acende, queima e esfria para laranja, como uma composição real. As caudas são faíscas que perdem velocidade rápido e ficam para trás.
- **Visual.** Cada estrela é uma risca fina na direção do movimento, com um ponto pequeno na frente. Sem halos grandes nem névoa, que é o que denuncia efeito de computador.
- **Som.** Sintetizado em tempo real, sem arquivos, e calibrado em gravações reais (veja abaixo). A força do estouro cresce com o calibre (cerca de 15 dB de 3 a 10 polegadas) e varia com o tipo de bomba. Chega com o atraso físico da distância (a 350 m são cerca de 1 s) e perde agudos com ela. O estouro vem em pulsos, com os primeiros ecos do relevo entre 0,23 e 0,37 s. O disparo do tubo, o pop da crossette e o estalo do crackle reaproveitam o mesmo pulso em outra velocidade. As estrelas também chiam enquanto queimam (o cintilante). A textura são estalos soltos de 4 a 11 ms (tom amortecido de 1,8 a 4,6 kHz com um pouco de ruído), sem leito contínuo, com amplitudes desiguais e a faixa de frequência tirada de trechos de chiado de gravações reais de fogos e volume cerca de 20 dB abaixo do estouro. Ainda é aproximação, calibrada em uma única gravação longa. Strobe e willow são as que mais chiam, e o som só aparece de perto porque o ar come os agudos com a distância.

## Tipos de bomba

Peony, Mum (crisântemo, com cauda), Ring (anel num plano aleatório), Heart (coração), Willow (salgueiro dourado), Palm (palmeira), Crossette (as estrelas se dividem em cruz), Crackle (estrelas que estalam ao fim) e Strobe (estrelas piscantes).

## Efeitos de solo

Boa parte de um show real acontece perto do chão. Todos nascem na crista do relevo, entre 280 e 420 m da câmera, e usam o mesmo pool de partículas, o mesmo relógio e a mesma câmera lenta das bombas.

- **Cake.** Uma bateria de 9 a 36 tubos que atira bombas de 1 a 3 polegadas, uma a cada 0,09 a 0,17 s. O tubo é inclinado até uns 29 graus. Os padrões são leque para a esquerda, leque para a direita, V (os tubos se alternam abrindo para os dois lados), linha (tubos lado a lado, todos na vertical) e aleatório. A cor muda a cada tubo, alterna entre duas ou fica fixa, e cada bateria tem um tipo de efeito (peony, mum, willow, crackle ou strobe) ou mistura vários. Cada tubo faz o disparo e o estouro com som próprio. O estouro tem menos estrelas que o de uma bomba maior e o som é mais curto, para a bateria não estourar o limite de vozes.
- **Roman candle.** Um tubo que lança bolas de estrela, uma por vez, a cada 0,4 a 1 s. Cada bola sobe em arco (30 a 55 m, uns 3 s até o apogeu, com arrasto próprio) deixando cauda de faíscas, com cores alternadas. Cerca de 40% abrem uma bolinha de estrelas no apogeu, com estalo curto. As outras só queimam até cair.
- **Fountain e gerb.** Um bico no chão joga faíscas balísticas, cada uma com a velocidade que a leva a uma altura sorteada dado o seu arrasto, então poucas chegam ao topo e a maioria fica perto da base. A fonte sobe de 3 a 9 m num cone aberto, o gerb de 6 a 12 m num jato estreito. Duram de 12 a 25 s a fonte e de 8 a 14 s o gerb, acendem em 0,7 s e morrem em 1,6 s. A cor é dourada (esfria para laranja) ou prateada (branco para ouro pálido). A emissão respeita a qualidade adaptativa e para em 92% do pool, acima do ponto em que as caudas das bombas já pararam, para a fonte não apagar no finale.
- **Som.** Uma voz em laço por jato, que acompanha o `timeScale` e se apaga junto com a queima. É ruído filtrado com oscilação lenta de amplitude. O gerb ganha um rumor grave e a fonte ganha estalinhos esparsos. Chega com o atraso da distância e perde agudos com ela, e fica uns 23 dB abaixo do estouro a 350 m.

O que é aproximação nos efeitos de solo. Nenhum desses sons foi calibrado em gravação real, ao contrário do estouro, e os níveis e o espectro são estimativas. O arrasto das faíscas (0,035 a 0,07 por metro), o das bolas de roman candle (0,012) e as alturas são plausíveis, não medidos. O relevo é uma silhueta pintada, então a base do efeito é posta na crista dele e não no chão de verdade. As faíscas não colidem com o solo, apagam antes de chegar nele. O arrasto da subida das bombas de cake usa o mesmo modelo das bombas grandes, e a inclinação só soma velocidade lateral ao apogeu pedido. A abertura do roman candle é um estouro esférico simples com 16 estrelas, sem calibre real por trás.

## Controles

| Ação | Mouse ou toque | Teclado |
| --- | --- | --- |
| Lançar uma bomba onde tocar | clique ou toque | |
| Tipo de bomba | chips da barra | `1` a `9`, `0` aleatório |
| Show automático (começa desligado) | botão play | `A` |
| Câmera lenta (o som também desacelera, ficando mais grave e atrasado) | botão relógio | `S` |
| Som | botão alto-falante | `M` |
| Finale | botão de brilho | `Espaço` |
| Tela cheia | botão de cantos | `F` |
| Efeitos de solo, menu com fonte, roman candle, cake e gerb | botão de jato | `G` acende o próximo da sequência, `U` fonte, `R` roman candle, `C` cake, `E` gerb |
| Esconder a barra | | `H` |

O show automático é um roteiro de atos que se alternam, com pausa entre eles. Tem abertura, varredura de lado a lado com troca de cor, pares em espelho, cortina de willow e palm, destaque de uma bomba figurada, rajada de strobe e crackle, tema de cor e crescendo. A abertura acende duas fontes nos lados. Há também um leque de duas baterias que se cruzam, três roman candles com bombas pequenas e uma fileira de fontes e gerbs sob willows e crossettes. Depois de alguns atos vem o grande final, que soma fontes, baterias e gerbs ao solo, e o roteiro recomeça.

A barra some sozinha depois de alguns segundos parados. Com `prefers-reduced-motion`, o clarão das explosões e o piscar das estrelas ficam bem mais suaves.

## Rodando

```bash
pnpm install
pnpm dev
```

## Estrutura

```
src/
├── physics.ts            Constantes físicas e fórmulas (arrasto, apogeu, raio)
├── index.ts              Liga o motor, o show automático e a interface
├── style.css
├── ground.css            Estilo do menu de efeitos de solo
└── modules/
    ├── Engine.ts         Câmera, cascos em voo, clarões, desenho e laço principal
    ├── Particles.ts      Estrelas e faíscas num pool de arrays tipados
    ├── Shells.ts         Os nove tipos de bomba e as paletas de cor
    ├── Ground.ts         Cake, roman candle, fonte e gerb
    ├── GroundControls.ts Botão, menu e atalhos dos efeitos de solo
    ├── Audio.ts          Síntese de som, atraso e filtragem por distância
    ├── Show.ts           Show automático e finale
    ├── Controls.ts       Barra, atalhos e estados
    └── Sprites.ts        Pontos e clarões pré-renderizados
```

## Como o som foi calibrado

Analisei 66 estouros isolados de gravações abertas do Wikimedia Commons, em `tools/audio-analysis/`. O som que eu tinha feito antes era um subwoofer. Nas gravações a energia dos primeiros 150 ms fica em 200 a 500 Hz (53%) e 500 a 1500 Hz (23%), com quase nada abaixo de 80 Hz e acima de 4 kHz. A subida leva uns 2 ms e cai uns 16 dB em 30 ms. O estouro não é um golpe só, vem em pulsos.

| Medida | Gravações | Sintético |
| --- | --- | --- |
| Subida (10 a 90%) | 2,2 ms | 1,9 ms |
| 200 a 500 Hz nos primeiros 150 ms | 53% | 53% |
| 500 a 1500 Hz nos primeiros 150 ms | 23% | 32% |
| Centroide espectral | 428 Hz | 461 Hz |

Para refazer, rode `fetch.py`, `events.py`, `features.py`, `curves.py`, `fit.py` e `synth_cmp.py` nessa ordem. Precisa de Python com numpy e scipy e de ffmpeg.

## Desempenho

As riscas são agrupadas por cor, alfa e espessura, e cada grupo vira um único `stroke`. Céu, estrelas e relevo são pintados uma vez. As partículas ficam em arrays tipados e o motor baixa a densidade das caudas sozinho se o quadro demorar.

## Aproximações assumidas

A subida do casco é acelerada em 2x (`ASCENT_SPEEDUP` em `physics.ts`) para o toque não esperar uns 5 s pelo estouro. Troque por 1 para tempo real. O restante segue os tempos físicos.
