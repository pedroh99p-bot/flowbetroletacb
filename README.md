# Flowbet Roleta Presell

Presell mobile-first e estatica para uma experiencia gamificada de roleta promocional da Flowbet, pronta para deploy na Vercel.

## Oferta

Fluxo promocional principal:

- Deposite R$20.
- Ative R$200 em saldo bonus.
- Use 3 giros controlados na roleta.
- Os 2 primeiros giros mostram quase acerto.
- O 3o giro desbloqueia o bonus e exibe o CTA final.

## Estrutura

```text
/index.html
/assets/css/styles.css
/assets/js/main.js
/assets/audio/click.mp3
/assets/audio/tick.mp3
/assets/audio/spin.mp3
/assets/audio/almost.mp3
/assets/audio/win.mp3
/assets/audio/popup.mp3
```

Os arquivos de audio podem ser adicionados depois nos caminhos acima. O JavaScript tenta usar os `.mp3` em HTTP/HTTPS e cai para sons sinteticos via Web Audio quando eles nao existem.

## Link de cadastro

Troque o link do CTA final em `index.html`, dentro do objeto `CONFIG`:

```js
window.CONFIG = {
  CTA_URL: "https://flowbet.bet/register?ref=FNDBPY3M",
};
```

## Pixels e tags

Os placeholders para GTM, Meta Pixel e TikTok Pixel estao no `<head>` do `index.html`.

O placeholder do `noscript` do GTM esta logo apos a abertura do `<body>`.

Os IDs tambem podem ser preenchidos no `CONFIG`:

```js
GTM_ID: "",
META_PIXEL_ID: "36368843496064161",
TIKTOK_PIXEL_ID: "",
USE_AUDIO_FILES: true,
```

Eventos emitidos pelo JavaScript: `PageView`, `IntroOfferClosed`, `SpinFirstClick`, `SpinSecondClick`, `SpinThirdClick`, `RewardShown`, `RegisterClick` e `TelegramClick` como compatibilidade legada.

## Teste local

Por ser um projeto estatico, basta abrir `index.html` no navegador.

Opcionalmente, use um servidor local:

```bash
npx serve .
```

## Deploy na Vercel

1. Importe o repositorio na Vercel.
2. Mantenha o preset como projeto estatico.
3. Nao configure comando de build.
4. Use a raiz do repositorio como output.

## Implementacao

A pagina usa o wallpaper Cloudinary como fundo em tela cheia, popup inicial de oferta, roleta com 8 fatias, 3 giros controlados, mini popups de quase acerto, modal final de bonus, timer de urgencia, CTA final configuravel e confete leve sem bibliotecas externas.

O som da catraca e calculado a partir do angulo atual da roleta durante a animacao. O tick dispara quando o ponteiro cruza a borda de um segmento, deixando a frequencia do som acompanhar a velocidade visual do giro.
