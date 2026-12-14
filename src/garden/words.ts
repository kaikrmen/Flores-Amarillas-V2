// Every sentence of the garden, in two languages.

const en = {
  title: 'Seven suns: a garden of yellow flowers',
  description: 'Plant up to seven sunflowers, water them, listen to the song they make and give your garden to someone.',
  counts: ['Seven suns', 'One sun', 'Two suns', 'Three suns', 'Four suns', 'Five suns', 'Six suns', 'Seven suns'],
  for: 'For',
  start: 'Tap the soil to plant a sunflower. Tap a sunflower to water it.',
  left: (n: number) => {
    if (n === 0) return 'No room for more. Water the ones that are still growing.'
    return n === 1 ? 'There is room for 1 more.' : `There is room for ${n} more.`
  },
  done: 'All seven are in bloom. Now listen to them.',
  full: 'This garden has room for seven sunflowers.',
  close: 'Not enough room there. Try a little further away.',
  planted: 'Planted. Now it needs water.',
  watered: 'It is growing.',
  bloom: 'It has bloomed!',
  grown: 'This one is in bloom. The bee is on its way.',
  meow: 'Meow!',
  listen: 'Listen to the garden',
  silence: 'Stop the music',
  listening: 'Each sunflower is a note. Left to right is time. Near is high and far is low.',
  give: 'Give this garden',
  photo: 'Take a picture',
  photoDone: 'Your picture is ready.',
  photoFail: 'The picture could not be made in this browser.',
  again: 'Start again',
  sure: 'Tap again to empty it',
  hour: 'Time of day',
  now: 'now',
  plantsList: 'Your sunflowers',
  stages: ['seed', 'sprout', 'stem', 'bud', 'in bloom'],
  slot: (n: number, stage: string) => `Sunflower ${n}, ${stage}.`,
  waterIt: 'Water it',
  visitIt: 'Send the bee',
  empty: 'Plant a sunflower here',
  pet: 'Pet the cat',
  to: 'Who is it for',
  note: 'A few words',
  noteDefault: 'Thank you for being my sun and my spring.',
  link: 'Copy link',
  linkDone: 'Link copied. Paste it in the chat.',
  linkManual: 'Your browser did not allow copying. Select the link and copy it.',
  linkLabel: 'Link to the garden',
  needName: 'Write a name to create the link.',
  needPlant: 'Plant at least one sunflower before you give the garden.',
  send: 'Send',
  shut: 'Close',
  mine: 'Go to my garden',
  language: 'Language',
  madeBy: 'Made by',
  code: 'Code',
  kofi: 'Water the flowers',
  noGl: 'Your browser cannot draw the garden in 3D. Try another browser or update this one.',
  lost: 'Nothing grows here.',
  back: 'Back to the garden',
  scene: (n: number, blooms: number) =>
    `A 3D garden that looks like a linocut print: red soil, hills, ${n} ${n === 1 ? 'sunflower' : 'sunflowers'}, ${blooms} in bloom, a black cat, a bee and a watering can. The buttons below do everything.`,
}

export type Words = typeof en

const es: Words = {
  title: 'Siete soles: un jardín de flores amarillas',
  description: 'Planta hasta siete girasoles, riégalos, escucha la canción que forman y regala tu jardín.',
  counts: ['Siete soles', 'Un sol', 'Dos soles', 'Tres soles', 'Cuatro soles', 'Cinco soles', 'Seis soles', 'Siete soles'],
  for: 'Para',
  start: 'Toca la tierra para plantar un girasol. Toca un girasol para regarlo.',
  left: (n) => {
    if (n === 0) return 'Ya no cabe otro. Riega los que siguen creciendo.'
    return n === 1 ? 'Cabe 1 girasol más.' : `Caben ${n} girasoles más.`
  },
  done: 'Los siete están en flor. Ahora escúchalos.',
  full: 'En este jardín caben siete girasoles.',
  close: 'Ahí no tiene espacio. Prueba un poco más lejos.',
  planted: 'Plantado. Ahora necesita agua.',
  watered: 'Está creciendo.',
  bloom: '¡Ha florecido!',
  grown: 'Este ya está en flor. La abeja va a verlo.',
  meow: '¡Miau!',
  listen: 'Escuchar el jardín',
  silence: 'Parar la música',
  listening: 'Cada girasol es una nota. De izquierda a derecha es el tiempo. Cerca es agudo y lejos es grave.',
  give: 'Regalar este jardín',
  photo: 'Sacar una foto',
  photoDone: 'Tu foto está lista.',
  photoFail: 'Este navegador no pudo hacer la foto.',
  again: 'Empezar de cero',
  sure: 'Toca otra vez para vaciarlo',
  hour: 'Hora del día',
  now: 'ahora',
  plantsList: 'Tus girasoles',
  stages: ['semilla', 'brote', 'tallo', 'botón', 'en flor'],
  slot: (n, stage) => `Girasol ${n}, ${stage}.`,
  waterIt: 'Regarlo',
  visitIt: 'Enviar a la abeja',
  empty: 'Plantar un girasol aquí',
  pet: 'Acariciar al gato',
  to: 'Para quién es',
  note: 'Unas palabras',
  noteDefault: 'Gracias por ser mi sol y mi primavera.',
  link: 'Copiar enlace',
  linkDone: 'Enlace copiado. Pégalo en el chat.',
  linkManual: 'Tu navegador no dejó copiar. Selecciona el enlace y cópialo.',
  linkLabel: 'Enlace del jardín',
  needName: 'Escribe un nombre para crear el enlace.',
  needPlant: 'Planta al menos un girasol antes de regalar el jardín.',
  send: 'Enviar',
  shut: 'Cerrar',
  mine: 'Ir a mi jardín',
  language: 'Idioma',
  madeBy: 'Hecho por',
  code: 'Código',
  kofi: 'Riega las flores',
  noGl: 'Tu navegador no puede dibujar el jardín en 3D. Prueba con otro navegador o actualiza este.',
  lost: 'Aquí no crece nada.',
  back: 'Volver al jardín',
  scene: (n, blooms) =>
    `Jardín en 3D con aspecto de grabado: tierra roja, colinas, ${n} ${n === 1 ? 'girasol plantado' : 'girasoles plantados'}, ${blooms} en flor, un gato negro, una abeja y una regadera. Puedes hacer todo con los botones de abajo.`,
}

export const WORDS = { en, es }
export type Language = keyof typeof WORDS

const KEY = 'siete-soles-language'
const isLanguage = (value: string | null): value is Language => value === 'en' || value === 'es'

/** A gift speaks the language of who sent it. Then ?lang=, then your last choice. */
export function firstLanguage(gift: Language | null): Language {
  const asked = new URLSearchParams(location.search).get('lang')
  if (gift) return gift
  if (isLanguage(asked)) return asked
  try {
    const saved = localStorage.getItem(KEY)
    if (isLanguage(saved)) return saved
  } catch {
    // Private windows may refuse.
  }
  return 'en'
}

export function rememberLanguage(language: Language) {
  try {
    localStorage.setItem(KEY, language)
  } catch {
    // Private windows may refuse.
  }
  const url = new URL(location.href)
  if (language === 'en') url.searchParams.delete('lang')
  else url.searchParams.set('lang', language)
  history.replaceState(null, '', url)
}
