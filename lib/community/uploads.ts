import 'server-only'

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024 // 15 MB
export const MAX_PDF_BYTES = 25 * 1024 * 1024 // 25 MB
export const MAX_MEMBER_QUOTA_BYTES = 1024 * 1024 * 1024 // 1 GB

export type AllowedUploadKind = 'image' | 'pdf' | 'bos_cover' | 'bos_banner'

export interface SniffedFile {
  kind: 'image' | 'pdf'
  mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic' | 'image/heif' | 'application/pdf'
  ext: string
}

export function sanitizeFilename(raw: string, fallbackExt: string): string {
  const base = (raw || 'upload').split(/[\\/]/).pop() ?? 'upload'
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, '_').replace(/_+/g, '_').slice(0, 110)
  if (!cleaned || cleaned === '.' || cleaned === '..') return 'upload.' + fallbackExt
  if (!cleaned.includes('.')) return cleaned + '.' + fallbackExt
  return cleaned
}

export function sniffFileMagic(buf: Uint8Array): SniffedFile | null {
  if (buf.length < 12) return null
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' }
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { kind: 'image', mime: 'image/png', ext: 'png' }
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return { kind: 'image', mime: 'image/webp', ext: 'webp' }
  }
  // HEIC/HEIF: ....ftyp(heic|heix|hevc|hevx|mif1|msf1|heif)
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    const brand = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]).toLowerCase()
    if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx') {
      return { kind: 'image', mime: 'image/heic', ext: 'heic' }
    }
    if (brand === 'heif' || brand === 'mif1' || brand === 'msf1') {
      return { kind: 'image', mime: 'image/heif', ext: 'heif' }
    }
  }
  // PDF: %PDF-
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d) {
    return { kind: 'pdf', mime: 'application/pdf', ext: 'pdf' }
  }
  return null
}

/**
 * Strip EXIF/GPS/XMP/IPTC/comment metadata from JPEG bytes without external native deps.
 * Removes APP1 (EXIF/XMP), APP2 (ICC/FlashPix), APP12/APP13 (IPTC/Photoshop), and COM markers.
 */
export function stripJpegExif(input: Uint8Array): Uint8Array {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return input
  const chunks: Uint8Array[] = [input.subarray(0, 2)]
  let offset = 2
  while (offset + 1 < input.length) {
    if (input[offset] !== 0xff) {
      // Unexpected byte; append remainder safely
      chunks.push(input.subarray(offset))
      break
    }
    // Skip padding 0xFF bytes
    while (offset + 1 < input.length && input[offset + 1] === 0xff) offset++
    if (offset + 1 >= input.length) break
    const marker = input[offset + 1]

    // Start of Scan (0xDA) or End of Image (0xD9): copy rest as-is
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(input.subarray(offset))
      break
    }
    // Standalone markers without length (RST0-RST7, SOI, TEM)
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      chunks.push(input.subarray(offset, offset + 2))
      offset += 2
      continue
    }
    if (offset + 3 >= input.length) {
      chunks.push(input.subarray(offset))
      break
    }
    const segLen = (input[offset + 2] << 8) | input[offset + 3]
    const segEnd = offset + 2 + segLen
    if (segLen < 2 || segEnd > input.length) {
      chunks.push(input.subarray(offset))
      break
    }
    // Strip APP1 (0xE1 EXIF/XMP), APP2 (0xE2), APP12 (0xEC), APP13 (0xED IPTC), APP14 (0xEE), COM (0xFE)
    const shouldStrip =
      marker === 0xe1 || marker === 0xe2 || marker === 0xec || marker === 0xed || marker === 0xee || marker === 0xfe
    if (!shouldStrip) {
      chunks.push(input.subarray(offset, segEnd))
    }
    offset = segEnd
  }
  const total = chunks.reduce((acc, c) => acc + c.length, 0)
  const out = new Uint8Array(total)
  let pos = 0
  for (const c of chunks) {
    out.set(c, pos)
    pos += c.length
  }
  return out
}

/**
 * Strip eXIf, tEXt, iTXt, zTXt chunks from PNG bytes.
 */
export function stripPngMetadata(input: Uint8Array): Uint8Array {
  if (input.length < 8) return input
  const chunks: Uint8Array[] = [input.subarray(0, 8)]
  const stripTypes = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt'])
  let offset = 8
  while (offset + 12 <= input.length) {
    const len =
      ((input[offset] << 24) >>> 0) |
      (input[offset + 1] << 16) |
      (input[offset + 2] << 8) |
      input[offset + 3]
    const type = String.fromCharCode(
      input[offset + 4],
      input[offset + 5],
      input[offset + 6],
      input[offset + 7]
    )
    const chunkEnd = offset + 12 + len
    if (chunkEnd > input.length) {
      chunks.push(input.subarray(offset))
      break
    }
    if (!stripTypes.has(type)) {
      chunks.push(input.subarray(offset, chunkEnd))
    }
    offset = chunkEnd
    if (type === 'IEND') break
  }
  const total = chunks.reduce((acc, c) => acc + c.length, 0)
  const out = new Uint8Array(total)
  let pos = 0
  for (const c of chunks) {
    out.set(c, pos)
    pos += c.length
  }
  return out
}

/**
 * Strip EXIF and XMP chunks from WebP RIFF container.
 */
export function stripWebpMetadata(input: Uint8Array): Uint8Array {
  if (input.length < 12) return input
  const chunks: Uint8Array[] = []
  let offset = 12
  while (offset + 8 <= input.length) {
    const fourcc = String.fromCharCode(
      input[offset],
      input[offset + 1],
      input[offset + 2],
      input[offset + 3]
    )
    const size =
      (input[offset + 4] |
        (input[offset + 5] << 8) |
        (input[offset + 6] << 16) |
        (input[offset + 7] << 24)) >>> 0
    const padded = size + (size % 2)
    const chunkEnd = offset + 8 + padded
    if (chunkEnd > input.length) {
      chunks.push(input.subarray(offset))
      break
    }
    if (fourcc !== 'EXIF' && fourcc !== 'XMP ') {
      chunks.push(input.subarray(offset, chunkEnd))
    }
    offset = chunkEnd
  }
  const bodyLen = chunks.reduce((acc, c) => acc + c.length, 0)
  const out = new Uint8Array(12 + bodyLen)
  out.set(input.subarray(0, 12), 0)
  const riffSize = 4 + bodyLen
  out[4] = riffSize & 0xff
  out[5] = (riffSize >>> 8) & 0xff
  out[6] = (riffSize >>> 16) & 0xff
  out[7] = (riffSize >>> 24) & 0xff
  let pos = 12
  for (const c of chunks) {
    out.set(c, pos)
    pos += c.length
  }
  return out
}

/**
 * Check PDF for dangerous embedded /JavaScript or /Launch actions.
 */
export function isPdfSafe(buf: Uint8Array): boolean {
  const sample = new TextDecoder('latin1').decode(buf)
  if (/\/JavaScript\b/i.test(sample) || /\/JS\b\s*[(<]/i.test(sample) || /\/Launch\b/i.test(sample)) {
    return false
  }
  return true
}

export function processUploadedBytes(buf: Uint8Array): {
  ok: true
  sniffed: SniffedFile
  cleaned: Uint8Array
  exifStripped: boolean
} | { ok: false; message: string } {
  const sniffed = sniffFileMagic(buf)
  if (!sniffed) {
    return { ok: false, message: 'Unsupported file type. Upload a JPG, PNG, WebP, HEIC/HEIF image or a PDF.' }
  }
  if (sniffed.kind === 'image' && buf.length > MAX_IMAGE_BYTES) {
    return { ok: false, message: 'Image exceeds the 15 MB per-file limit.' }
  }
  if (sniffed.kind === 'pdf' && buf.length > MAX_PDF_BYTES) {
    return { ok: false, message: 'PDF exceeds the 25 MB per-file limit.' }
  }
  if (sniffed.kind === 'pdf') {
    if (!isPdfSafe(buf)) {
      return { ok: false, message: 'This PDF contains embedded scripts or launch actions and cannot be uploaded.' }
    }
    return { ok: true, sniffed, cleaned: buf, exifStripped: false }
  }
  if (sniffed.mime === 'image/jpeg') {
    return { ok: true, sniffed, cleaned: stripJpegExif(buf), exifStripped: true }
  }
  if (sniffed.mime === 'image/png') {
    return { ok: true, sniffed, cleaned: stripPngMetadata(buf), exifStripped: true }
  }
  if (sniffed.mime === 'image/webp') {
    return { ok: true, sniffed, cleaned: stripWebpMetadata(buf), exifStripped: true }
  }
  return { ok: true, sniffed, cleaned: buf, exifStripped: false }
}
