// macOS text renderer (JXA), called by make-assets.mjs.
// argv: <fonts dir> <jobs.json>  jobs: [{ file, text, font, color, w, h }]
ObjC.import('AppKit')
ObjC.import('CoreText')

function hexColor(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  return $.NSColor.colorWithDeviceRedGreenBlueAlpha(c[0], c[1], c[2], 1)
}

function run([fontDir, jobsFile]) {
  for (const name of ['Regular', 'Bold']) {
    const url = $.NSURL.fileURLWithPath(`${fontDir}/${name}.ttf`)
    $.CTFontManagerRegisterFontsForURL(url, 1, null)
  }
  const json = $.NSString.stringWithContentsOfFileEncodingError(jobsFile, 4, null).js
  for (const { file, text, font, color, w, h } of JSON.parse(json)) {
    const width = w * [...text].length
    const nsFont = $.NSFont.fontWithNameSize(font, w / 0.6) // advance is 0.6 em
    if (nsFont.isNil()) throw new Error(`font not loaded: ${font}`)
    const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
      null, width, h, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0,
    )
    $.NSGraphicsContext.saveGraphicsState
    $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep))
    const attrs = $.NSMutableDictionary.alloc.init
    attrs.setObjectForKey(nsFont, $.NSFontAttributeName)
    attrs.setObjectForKey(hexColor(color), $.NSForegroundColorAttributeName)
    $(text).drawAtPointWithAttributes($.NSMakePoint(0, 0), attrs)
    $.NSGraphicsContext.restoreGraphicsState
    rep.representationUsingTypeProperties(4, $()).writeToFileAtomically(file, true)
  }
}
