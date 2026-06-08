# Flowbet Roleta Presell

Presell mobile-first e estática para uma experiência gamificada de roleta promocional da Flowbet, pronta para deploy na Vercel.

## Estrutura

```text
/index.html
/assets/css/styles.css
/assets/js/main.js
/assets/audio/click.mp3
/assets/audio/spin.mp3
/assets/audio/win.mp3
```

Os arquivos de áudio podem ser adicionados depois nos caminhos acima. O JavaScript já está preparado para tentar tocar os sons sem quebrar a página caso os arquivos ainda não existam.

## Link de cadastro

Troque o link do CTA final em `index.html`, dentro do objeto `CONFIG`:

```js
window.CONFIG = {
  CTA_URL: "https://flowbet.bet/register?ref=FNDBPY3M",
};
```

## Pixels e tags

Os placeholders para GTM, Meta Pixel e TikTok Pixel estão no `<head>` do `index.html`.

O placeholder do `noscript` do GTM está logo após a abertura do `<body>`.

Os IDs também podem ser preenchidos no `CONFIG`:

```js
GTM_ID: "",
META_PIXEL_ID: "36368843496064161",
TIKTOK_PIXEL_ID: "",
USE_AUDIO_FILES: false,
```

Eventos emitidos pelo JavaScript: `PageView`, `SpinFirstClick`, `SpinSecondClick`, `RewardShown`, `RegisterClick` e `TelegramClick` como compatibilidade legada.

Por padrão, os efeitos sonoros usam Web Audio para evitar erros quando os `.mp3` ainda não existem. Para usar os arquivos reais em `/assets/audio`, adicione `click.mp3`, `spin.mp3` e `win.mp3` e altere `USE_AUDIO_FILES` para `true`.

## Teste local

Por ser um projeto estático, basta abrir `index.html` no navegador.

Opcionalmente, use um servidor local:

```bash
npx serve .
```

## Deploy na Vercel

1. Importe o repositório na Vercel.
2. Mantenha o preset como projeto estático.
3. Não configure comando de build.
4. Use a raiz do repositório como output.

## Implementação

A página contém roleta com 8 fatias, duas rodadas scriptadas, parada em quase prêmio na primeira tentativa, liberação de 50 giros grátis na segunda, modal final com CTA para cadastro, timer vermelho e efeito leve de confetes sem bibliotecas externas.
