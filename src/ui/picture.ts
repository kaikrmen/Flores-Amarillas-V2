import type { Garden } from '@/garden/engine'
import { css, isDark, lampAt, paletteAt } from '@/garden/palette'

const WIDTH = 1080
const HEIGHT = 1350
const SUN = 320

async function drawing(svg: SVGSVGElement) {
  const image = new Image()
  image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
  await image.decode()
  return image
}

/** A poster of the garden: sky, sun, big letters and then the 3D scene on top. */
export async function takePicture(garden: Garden, hour: number, lines: string[], lamp: SVGSVGElement): Promise<File> {
  const face = await drawing(lamp)
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const pen = canvas.getContext('2d')!
  const inks = paletteAt(hour)
  const at = lampAt(hour)
  pen.fillStyle = css(inks.sky)
  pen.fillRect(0, 0, WIDTH, HEIGHT)

  pen.fillStyle = isDark(inks.sky) ? '#ffe9a8' : css(inks.ink)
  let y = 56
  let right = 0
  lines.forEach((line, i) => {
    const last = i === lines.length - 1
    pen.font = '100px "Siete Soles"'
    const room = WIDTH - 110 - (last ? SUN : 0)
    const size = Math.min((room / pen.measureText(line).width) * 100, 290)
    pen.font = `${size}px "Siete Soles"`
    y += size * 0.79
    pen.fillText(line, 52, y)
    if (last) right = 52 + pen.measureText(line).width
    y += size * 0.08
  })
  const x = (right + WIDTH - 20) / 2
  pen.drawImage(face, x - SUN / 2, 250 + (1 - at.y) * 380 - SUN / 2 + 60, SUN, SUN)
  garden.photo(WIDTH, HEIGHT, (scene) => pen.drawImage(scene, 0, 0, WIDTH, HEIGHT))
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'))
  return new File([blob], 'siete-soles.png', { type: 'image/png' })
}

/** On a phone it opens the menu to share. On a computer it saves the file. */
export async function handOver(file: File) {
  const phone = window.matchMedia('(pointer: coarse)').matches
  if (phone && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {}) // closing the menu is fine
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
