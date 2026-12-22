// macOS renderer for mockups.mjs: draws Zepp widgets with their real fonts and images.
// argv: <assets dir> <jobs.json>  jobs: [{ file, w, h, background?, tiles: [{ x, y, h, name, widgets }] }]
// Returns a list of texts that do not fit their box.
ObjC.import('AppKit')
ObjC.import('CoreText')

const rgb = (n) => $.NSColor.colorWithDeviceRedGreenBlueAlpha(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1)
const rounded = (x, y, w, h, r = 0) => {
  const radius = Math.min(r, w / 2, h / 2)
  return $.NSBezierPath.bezierPathWithRoundedRectXRadiusYRadius($.NSMakeRect(x, y, w, h), radius, radius)
}
const NAMES = { 'fonts/Medium.ttf': 'BeVietnamPro-Medium', 'fonts/Bold.ttf': 'BeVietnamPro-SemiBold' }
const images = {}

function attributes({ text_size, color, font }) {
  const attrs = $.NSMutableDictionary.alloc.init
  attrs.setObjectForKey(NAMES[font] ? $.NSFont.fontWithNameSize(NAMES[font], text_size) : $.NSFont.systemFontOfSize(text_size), $.NSFontAttributeName)
  attrs.setObjectForKey(rgb(color), $.NSForegroundColorAttributeName)
  return attrs
}

function drawLine(w, x, y, warn) {
  const attrs = attributes(w)
  const size = $(w.text).sizeWithAttributes(attrs)
  if (size.width > w.w + 0.5) warn(`"${w.text}" is ${Math.ceil(size.width)}px wide in a ${w.w}px box`)
  if (w.text_size * 1.2 > w.h) warn(`"${w.text}" is too tall for its box`)
  const shift = { CENTER_H: 0.5, RIGHT: 1 }[w.align_h] || 0
  $(w.text).drawAtPointWithAttributes($.NSMakePoint(x + (w.w - size.width) * shift, y + (w.h - size.height) / 2), attrs)
}

function drawWrapped(w, x, y, warn) {
  const attrs = attributes(w)
  const lines = ['']
  for (const word of w.text.split(' ')) {
    const longer = `${lines[lines.length - 1]} ${word}`.trim()
    if ($(longer).sizeWithAttributes(attrs).width > w.w) lines.push(word)
    else lines[lines.length - 1] = longer
  }
  const h = Math.round(w.text_size * 1.3)
  if (lines.length * h > w.h) warn(`"${w.text}" needs ${lines.length * h}px of ${w.h}px`)
  lines.forEach((text, i) => drawLine({ ...w, text, h }, x, y + w.h - (i + 1) * h, warn))
}

function drawImage(file, x, bottomOfScreen, top, dir) {
  images[file] = images[file] || $.NSImage.alloc.initWithContentsOfFile(`${dir}/${file}`)
  const rep = images[file].representations.objectAtIndex(0)
  const [w, h] = [Number(rep.pixelsWide), Number(rep.pixelsHigh)]
  images[file].drawInRect($.NSMakeRect(x, bottomOfScreen - top - h, w, h))
}

function draw(w, x0, bottom, dir, warn) {
  const x = x0 + w.x
  const y = bottom - w.y - w.h // AppKit's origin is at the bottom
  if (w.type === 'IMG') drawImage(w.src, x, bottom, w.y, dir)
  if (w.type === 'TEXT' && w.text) (w.text_style === 'WRAP' ? drawWrapped : drawLine)(w, x, y, warn)
  if (w.type === 'FILL_RECT') {
    rgb(w.color).setFill
    rounded(x, y, w.w, w.h, w.radius).fill
  }
  if (w.type === 'ARC') {
    rgb(w.color).setStroke
    const path = $.NSBezierPath.bezierPath
    path.appendBezierPathWithArcWithCenterRadiusStartAngleEndAngleClockwise($.NSMakePoint(x + w.w / 2, y + w.h / 2),
      (w.w - w.line_width) / 2, -w.start_angle, -w.end_angle + (w.end_angle - w.start_angle >= 360 ? 0.01 : 0), true)
    path.setLineWidth(w.line_width)
    path.stroke
  }
  if (w.type === 'QRCODE') {
    rgb(0xffffff).setFill
    rounded(x0 + w.bg_x, bottom - w.bg_y - w.bg_h, w.bg_w, w.bg_h, w.bg_radius).fill
    drawLine({ text: 'QR', text_size: 60, color: 0x888888, align_h: 'CENTER_H', w: w.w, h: w.h }, x, y, warn)
  }
  if (w.type === 'BUTTON' && w.normal_color !== undefined) {
    rgb(w.normal_color).setFill
    rounded(x, y, w.w, w.h, w.radius).fill
    drawLine({ ...w, align_h: 'CENTER_H' }, x, y, warn)
  }
}

function run([dir, jobsFile]) {
  for (const f of ['Medium', 'Bold']) $.CTFontManagerRegisterFontsForURL($.NSURL.fileURLWithPath(`${dir}/fonts/${f}.ttf`), 1, null)
  const warnings = new Set()
  const jobs = JSON.parse($.NSString.stringWithContentsOfFileEncodingError(jobsFile, 4, null).js)
  for (const { file, w: width, h: height, background, tiles } of jobs) {
    const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
      null, width, height, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0,
    )
    $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep))
    if (background !== undefined) {
      rgb(background).setFill
      $.NSRectFill($.NSMakeRect(0, 0, width, height))
    }
    for (const { x, y, h, name, widgets } of tiles) {
      const bottom = height - y
      const tall = h || 450
      if (background !== undefined) {
        drawLine({ text: name, text_size: 20, color: 0xffffff, align_h: 'CENTER_H', w: 390, h: 30 }, x, bottom + 2, () => {})
      }
      $.NSGraphicsContext.saveGraphicsState
      rounded(x, bottom - tall, 390, tall, 86).addClip // the rounded glass hides the corners
      rgb(0).setFill
      $.NSRectFill($.NSMakeRect(x, bottom - tall, 390, tall))
      for (const w of widgets) draw(w, x, bottom, dir, (text) => warnings.add(`${name}: ${text}`))
      $.NSGraphicsContext.restoreGraphicsState
    }
    rep.representationUsingTypeProperties(4, $()).writeToFileAtomically(file, true)
  }
  return [...warnings].join('\n')
}
