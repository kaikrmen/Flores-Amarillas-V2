# Seven suns

```text
      \ | /          .-.-.-.            \ | /
    '-.;;;.-'       ( o0@0o )         '-.;;;.-'
   -==;;;;;==-       '-.|.-'         -==;;;;;==-
    .-';;;'-.          \|  _          .-';;;'-.      /\_/\
      / | \          _  |_/ )           / | \       ( o.o )
        |  _        ( \_|                 | _        > ^ <
   _    |_/ )        \  |            _    |/ )      /|   |\
  ( \___|            `\ |           ( \___|        (_|   |_)
~~~~~~~~|~~~~~~~~~~~~~~~|~~~~~~~~~~~~~~~~~|~~~~~~~~~~~~~~~~~~
```

A small 3D garden of yellow flowers that looks like a linocut print. You plant up to seven sunflowers, water them, and they play a song together. There is a bee, a cat and a worm.

![Watering buds until seven sunflowers are open, then the day turns into sunset and night](docs/garden.gif)

In Latin America, people give yellow flowers on 21 September. This garden is a way to give them from far away.

## How to use it

1. **Plant.** Tap the red soil. There is room for seven sunflowers.
2. **Water.** Tap a sunflower. The can flies to it and it grows: seed, sprout, stem, bud, flower.
3. **Listen.** Press "Listen to the garden". Every sunflower is a note, so where you plant decides the song.
4. **Give it.** Press "Give this garden", write a name and a few words, and send the link. The page opens with your garden and your message.
5. **Keep it.** "Take a picture" makes a poster of your garden. The garden itself is saved in your browser, so it waits for you.

You can move the hour of the day with the slider. At night there are fireflies. Everything also works with the keyboard, and the cat likes to be petted.

## Run it

You need [Node.js](https://nodejs.org) 20.9 or newer.

```bash
git clone https://github.com/kaikrmen/Flores-Amarillas-V2.git
cd Flores-Amarillas-V2
npm install
npm run dev
```

Open http://localhost:3000. To make it yours, fork it and start with `src/garden/words.ts` (every sentence) and `src/garden/palette.ts` (the colours of each hour).

`npm run build` writes the finished site to `out/`. They are plain files, so any host works. `npm run preview` shows them on your computer. Outside Vercel, set `NEXT_PUBLIC_SITE_URL` to the address of your site before you build, so that shared links show the right picture.

## How it works

### A print, not a photo

There are no lights, no textures and no shadows from the 3D library. Each surface has one flat colour and a set of carved lines. Where the sun hits, the lines are thin. In the shade they get thicker, until they touch and become solid ink. One small function in `src/garden/shaders.ts` does it, and it is called `carve`.

The shadows on the soil are the same flowers drawn a second time, flattened along the light.

### Seeds and the golden angle

Seed number `n` of a sunflower goes here:

```js
angle = n * 137.5 // degrees
distance = Math.sqrt(n)
```

Real sunflowers do it too, because it leaves no gaps. Try another angle in `src/garden/plants.ts` and watch the pattern break into spokes.

### Petals that bend

Each petal is one small sheet. The graphics card bends it: closed and upright in the bud, flat when the flower opens, with the tip a little back. A garden with seven flowers has 385 petals and sepals and 1190 seeds, but the card draws all the petals in one go, and all the seeds in another. That is why it runs on a phone.

### The garden is a score

From left to right is time. Far is low and near is high. The notes come from a scale of five notes, so any garden sounds good. The sound is made in the browser with the Web Audio API. There are no recordings.

### The files

| Folder | What is inside |
| --- | --- |
| `src/garden` | The garden: flowers, cat, music, colours, words |
| `src/ui` | The page around it: letters, sun, buttons, card, picture |
| `scripts` | The content policy added after the build, and a small preview server |

Made with Next.js, React and three.js.

## Privacy

Your garden stays in your browser. A gift travels in the link, after the `#`, and browsers do not send that part to the server. Anyone with the link can read it. Names and messages are shown as plain text, and the page loads nothing from other sites.

## En español

**Siete soles** es un jardín en 3D de flores amarillas con aspecto de grabado.

1. Toca la tierra para plantar un girasol. Caben siete.
2. Toca un girasol para regarlo y verlo crecer.
3. Pulsa "Escuchar el jardín": cada girasol es una nota, y el lugar donde lo plantas decide la canción.
4. Pulsa "Regalar este jardín", escribe un nombre y unas palabras, y envía el enlace.
5. Con "Sacar una foto" guardas un póster de tu jardín.

La página empieza en inglés. Para verla en español, pulsa "Español" o añade `?lang=es` a la dirección. Para usar el código: `npm install` y `npm run dev`. Todas las frases están en `src/garden/words.ts`.

## Licence

[MIT](LICENSE). The fonts are [Londrina Solid](https://fonts.google.com/specimen/Londrina+Solid) (reduced and renamed "Siete Soles") and [Rosario](https://fonts.google.com/specimen/Rosario), both under the SIL Open Font License. Their texts are in `src/fonts/`.

Made by Carmen Cecilia León: [GitHub](https://github.com/kaikrmen), [LinkedIn](https://www.linkedin.com/in/krmenkashi).
