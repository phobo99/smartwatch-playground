// macOS text renderer, called by tools/assets.mjs.
// argv: <fonts dir> <jobs.json>
// job: { file, text, font: 'Bold' | 'Medium', size, color, w?, h, base?, align? }
//   w: box width (auto when missing), base: baseline from the top (default: caps centred).
// Returns the texts that are wider than their box.
ObjC.import('AppKit')
ObjC.import('CoreText')

const NAMES = { Bold: 'BeVietnamPro-SemiBold', Medium: 'BeVietnamPro-Medium' }

function hexColor(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  return $.NSColor.colorWithDeviceRedGreenBlueAlpha(c[0], c[1], c[2], 1)
}

function run([fontDir, jobsFile]) {
  for (const f of ['Medium', 'Bold']) $.CTFontManagerRegisterFontsForURL($.NSURL.fileURLWithPath(`${fontDir}/${f}.ttf`), 1, null)
  const warnings = []
  const jobs = JSON.parse($.NSString.stringWithContentsOfFileEncodingError(jobsFile, 4, null).js)
  for (const { file, text, font, size, color, w, h, base, align } of jobs) {
    const nsFont = $.NSFont.fontWithNameSize(NAMES[font], size)
    if (nsFont.isNil()) throw new Error(`font not loaded: ${font}`)
    const attrs = $.NSMutableDictionary.alloc.init
    attrs.setObjectForKey(nsFont, $.NSFontAttributeName)
    attrs.setObjectForKey(hexColor(color), $.NSForegroundColorAttributeName)
    const textW = $(text).sizeWithAttributes(attrs).width
    const width = w || Math.ceil(textW) + 2
    if (textW > width + 0.5) warnings.push(`"${text}" is ${Math.ceil(textW)}px wide in ${width}px (${file})`)
    const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
      null, width, h, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0,
    )
    $.NSGraphicsContext.saveGraphicsState
    $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep))
    const baseline = h - (base === undefined ? (h + nsFont.capHeight) / 2 : base) // AppKit counts from the bottom
    const x = { center: (width - textW) / 2, right: width - textW - 1 }[align] ?? 1
    $(text).drawAtPointWithAttributes($.NSMakePoint(x, baseline + nsFont.descender), attrs)
    $.NSGraphicsContext.restoreGraphicsState
    rep.representationUsingTypeProperties(4, $()).writeToFileAtomically(file, true)
  }
  return warnings.join('\n')
}
