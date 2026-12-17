# Prisma Uno v3.1

Jogo de cartas estilo UNO em PWA, 100% client-side, publicado no GitHub Pages:
**https://ederdandan.github.io/prisma-uno/**

## Modos

- **Solo (1v3)** contra bots (Fácil, Médio e Difícil de verdade)
- **Dupla 2v2** com pontuação por equipe
- **Local 2P/4P** pass-and-play com cortina de privacidade
- **Sala P2P** para 2–4 pessoas (completa com bots se quiser): cada aparelho
  vê só a própria mão, o anfitrião valida as jogadas. Quem sai ou cai vira
  bot e reassume o lugar ao voltar (botão “Voltar para a sala”, mesmo código).
  Se o criador/anfitrião sair ou cair, outro jogador assume como anfitrião
  (eleição pelo menor lugar, com reconexão automática dos demais) e a partida
  continua do mesmo ponto; o antigo anfitrião pode voltar e reassumir o lugar.

## Regras configuráveis

Empilhamento (+2/+2, +4/+4), regra 7-0, compra contínua, Jump-In,
desafio do +4 (vale pelo total acumulado, também contra bots) e timer de
turno de 25s que pausa em modais e na cortina. Presets **Oficial** e **Casa**.
Meta de 500 pontos, lojinha com moedas, 4 temas, stickers e perfil local.

Sem CDN para jogar solo: PeerJS e QR Code só carregam ao abrir a sala P2P.
Instalável como PWA (manifest + service worker, funciona offline no solo/local).

## Testes

```bash
node tests/test-harness.js
```

Roda 34 partidas variadas (motor: solo/dupla/local, 3 dificuldades, 4
conjuntos de regras; online simulado: 2–4 humanos com/sem bots, mão secreta,
queda e retorno) mais regressões dos bugs da v2 e um teste de migração com
rede Peer falsa entre 3 aparelhos: convidado cai e volta, anfitrião cai e
outro assume, antigo anfitrião volta e reassume, e transferência voluntária.
