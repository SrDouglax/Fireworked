# Fireworked

![Um show no lago, com bombas, fontes e o reflexo na água](docs/demo.gif)

Simulador de fogos de artifício em TypeScript e Canvas 2D, sem dependências em runtime. A ideia é reproduzir a dinâmica real de uma queima, em metros e segundos, em vez de só desenhar partículas bonitas.

## Como a física funciona

- **Subida do casco.** Arrasto quadrático e gravidade. A velocidade de saída é calculada para que o ápice caia na altitude pedida, e a espoleta estoura perto desse ponto. Um casco de 6" sobe uns 130 m em cerca de 5 s.
- **Estrelas.** Cada estrela segue `a = g - k·|v|·v`, em 3D. A velocidade inicial é resolvida a partir de `r(t) = ln(1 + k·v0·t) / k`, para que a esfera atinja o raio certo no tempo de formação, que cresce com a raiz do raio (0,8 s num 3", 1,25 s num 6", 1,6 s num 10"). Depois as estrelas ficam penduradas e caem pela velocidade terminal.
- **Calibre.** A altitude do estouro cresce com o calibre (22 m por polegada) e o raio da esfera também (7,5 m por polegada). Tocar mais alto na tela dispara um calibre maior.
- **Câmera.** Pinhole, a 350 m dos tubos, com perspectiva real. Bombas mais distantes ficam menores.
- **Cor e queima.** Cada estrela acende, queima e esfria para laranja, como uma composição real. As caudas são faíscas que perdem velocidade rápido e ficam para trás.
- **Distância.** O controle Distance afasta ou aproxima o observador. Tudo é posto mais longe em profundidade e em lateral, a altitude em metros não muda, então as bombas ficam menores e o som chega mais tarde e mais abafado. Os efeitos de solo e as bombas seguem a mesma regra.
- **Cenário.** As bombas sobem sobre um lago, com a margem distante no horizonte. O reflexo é o próprio quadro espelhado abaixo do horizonte, em faixas finas com ondulação que cresce para perto de quem olha e brilho que some com a profundidade. É um reflexo comprimido na vertical (fator 0,55), não um espelho 1 para 1, para caber mais céu na água.
- **Estrelas do fundo.** Giram em torno do polo celeste no ritmo real da Terra (15° por hora, uns 3 px em 10 minutos, quase imperceptível) e cintilam, que é o que de fato se vê mexer. A cintilação é maior perto do horizonte. De tempos em tempos cruza um meteoro esporádico, de 2 a 5 minutos entre eles. Seguem a câmera lenta.
- **Visual.** Cada estrela é uma risca fina na direção do movimento, com um ponto pequeno na frente. Sem halos grandes nem névoa, que é o que denuncia efeito de computador.
- **Som.** Sintetizado em tempo real, sem arquivos, e calibrado em gravações reais (veja abaixo). A força do estouro cresce com o calibre (cerca de 15 dB de 3 a 10 polegadas) e varia com o tipo de bomba. Chega com o atraso físico da distância (a 350 m são cerca de 1 s) e perde agudos com ela. O estouro vem em pulsos, com os primeiros ecos do relevo entre 0,23 e 0,37 s. O disparo do tubo, o pop da crossette e o estalo do crackle reaproveitam o mesmo pulso em outra velocidade. As estrelas também chiam enquanto queimam (o cintilante). A textura são estalos soltos de 4 a 11 ms (tom amortecido de 1,8 a 4,6 kHz com um pouco de ruído), sem leito contínuo, com amplitudes desiguais e a faixa de frequência tirada de trechos de chiado de gravações reais de fogos e volume cerca de 20 dB abaixo do estouro. Ainda é aproximação, calibrada em uma única gravação longa. Strobe e willow são as que mais chiam, e o som só aparece de perto porque o ar come os agudos com a distância.

## Tipos de bomba

Peony, Mum (crisântemo, com cauda), Ring (anel num plano aleatório), Heart (coração), Willow (salgueiro dourado), Palm (palmeira), Crossette (as estrelas se dividem em cruz), Crackle (estrelas que estalam ao fim) e Strobe (estrelas piscantes).

- **Color change.** Cada estrela troca de cor no meio da queima (vermelho para verde, prata para dourado, azul para dourado). O instante varia entre 26% e 38% da vida de cada estrela. No pool de partículas é só um segundo id de cor e a vida restante em que a troca acontece, então não há custo extra por quadro além de uma comparação.
- **Pistil.** Esfera principal com um núcleo menor de outra cor, de queima um pouco mais curta, num par de alto contraste.
- **Brocade.** Estrelas de 5,6 a 7 s com caudas densas e douradas, de muito arrasto, que ficam para trás e caem como fios. É mais pesada e longa que o willow.
- **Dahlia.** Poucas estrelas grandes com cauda, em pétalas de três estrelas espalhadas por igual pela esfera.
- **Horsetail.** Leque estreito para cima. As estrelas sobem, perdem velocidade e caem em arcos com caudas longas.
- **Whistle.** Estrelas rápidas que assobiam. O assobio é sintético, veja abaixo.
- **Salute.** Só clarão e estouro seco, com poucas faíscas brancas. O clarão é intenso e dura uns 0,1 s.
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
| Tipo de bomba | seletor da barra, que abre uma grade de ícones com prévia viva da bomba sob o cursor | `1` a `9` e `Q W E R T Y U`, `0` aleatório, `[` e `]` ciclam |
| Show automático (começa desligado) | botão play | `A` |
| Calibre da próxima bomba (Auto usa a altura do toque) | botão de ajustes, linha Size | `-` e `=` |
| Cores da próxima bomba | botão de ajustes, linha Color | |
| Distância do observador (175 m, 350 m, 700 m, 1 km) | botão de ajustes, linha Distance | |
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
    ├── Shells.ts         Os tipos de bomba e as paletas de cor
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

## Som das bombas novas

- **Whistle.** Cada bomba solta de 3 a 9 assobios ao mesmo tempo, um tom puro por estrela que desce (60% dos casos, de 1,5 a 3 kHz, para 50 a 70% da frequência) ou sobe (de 0,8 a 1,8 kHz, 1,35 a 1,8 vez), sempre entre 800 e 3000 Hz, com vibrato de 5 a 8 Hz e 1,2% de profundidade, durando de 1 a 1,9 s. Chegam com o atraso da distância (distância dividida por 343 m/s) mais um escalonamento de até 0,35 s. Com a distância o ar tira mais dos tons agudos (perto de 5 dB/km a 1 kHz, crescendo com a frequência elevada a 1,3). O volume segue o calibre. A câmera lenta divide o atraso e multiplica a frequência, como o resto do som. Não é calibrado em gravação real, os números vêm de ordem de grandeza.
- **Salute.** Uma pancada só, sem a sequência de pulsos do estouro comum, mais grave, com corte de agudos em 3 kHz (4,2 kHz no estouro comum) e eco do relevo logo depois. Fica uns 4 a 8 dB acima do estouro comum nos primeiros 150 ms.

## Desempenho

As riscas são agrupadas por cor, alfa e espessura, e cada grupo vira um único `stroke`. Céu, estrelas e relevo são pintados uma vez. As partículas ficam em arrays tipados e o motor baixa a densidade das caudas sozinho se o quadro demorar. As bombas de cauda longa (brocade, horsetail) usam menos estrelas, para que o total de faíscas fique perto do do willow.

## Aproximações assumidas

Tudo roda em tempo real, inclusive a subida do casco (uns 5 s num 6"). `ASCENT_SPEEDUP` em `physics.ts` aceita um fator maior que 1 para comprimir só a subida, se a espera incomodar.
