import 'server-only'

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024 // 15 MB
export const MAX_PDF_BYTES = 25 * 1024 * 1024 // 25 MB
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024 // 50 MB (BoS member audio cap)
export const MAX_PRACTICE_AUDIO_BYTES = 100 * 1024 * 1024 // 100 MB (Audio Practices Library)
export const MAX_MEMBER_QUOTA_BYTES = 1024 * 1024 * 1024 // 1 GB

export type AllowedUploadKind = 'image' | 'pdf' | 'audio' | 'bos_cover' | 'bos_banner'

export interface SniffedFile {
  kind: 'image' | 'pdf' | 'audio'
  mime:
    | 'image/jpeg'
    | 'image/png'
    | 'image/webp'
    | 'image/heic'
    | 'image/heif'
    | 'application/pdf'
    | 'audio/mpeg'
    | 'audio/mp4'
    | 'audio/wav'
    | 'audio/webm'
    | 'audio/ogg'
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
  // RIFF container: WebP or WAV
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) {
    if (buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) {
      return { kind: 'image', mime: 'image/webp', ext: 'webp' }
    }
    if (buf[8] === 0x57 && buf[9] === 0x41 && buf[10] === 0x56 && buf[11] === 0x45) {
      return { kind: 'audio', mime: 'audio/wav', ext: 'wav' }
    }
  }
  // ISO BMFF (....ftyp....): HEIC/HEIF or M4A/MP4 audio
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    const brand = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]).toLowerCase()
    if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx') {
      return { kind: 'image', mime: 'image/heic', ext: 'heic' }
    }
    if (brand === 'heif' || brand === 'mif1' || brand === 'msf1') {
      return { kind: 'image', mime: 'image/heif', ext: 'heif' }
    }
    if (brand === 'm4a ' || brand === 'm4b ' || brand === 'mp42' || brand === 'isom' || brand === 'qt  ') {
      return { kind: 'audio', mime: 'audio/mp4', ext: 'm4a' }
    }
  }
  // PDF: %PDF-
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d) {
    return { kind: 'pdf', mime: 'application/pdf', ext: 'pdf' }
  }
  // MP3: ID3 tag or MPEG audio frame sync (FF FB / FF F3 / FF F2 / FF FA)
  if (
    (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0 && (buf[1] & 0x06) !== 0)
  ) {
    return { kind: 'audio', mime: 'audio/mpeg', ext: 'mp3' }
  }
  // OGG: OggS
  if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) {
    return { kind: 'audio', mime: 'audio/ogg', ext: 'ogg' }
  }
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { kind: 'audio', mime: 'audio/webm', ext: 'webm' }
  }
  return null
}

/**
 * Strip EXIF/GPS/XMP/IPTC/comment metadata from JPEG bytes without external native deps.
 */
export function stripJpegExif(input: Uint8Array): Uint8Array {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return input
  const chunks: Uint8Array[] = [input.subarray(0, 2)]
  let offset = 2
  while (offset + 1 < input.length) {
    if (input[offset] !== 0xff) {
      chunks.push(input.subarray(offset))
      break
    }
    while (offset + 1 < input.length && input[offset + 1] === 0xff) offset++
    if (offset + 1 >= input.length) break
    const marker = input[offset + 1]
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(input.subarray(offset))
      break
    }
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

export function isPdfSafe(buf: Uint8Array): boolean {
  const sample = new TextDecoder('latin1').decode(buf)
  if (/\/JavaScript\b/i.test(sample) || /\/JS\b\s*[(<]/i.test(sample) || /\/Launch\b/i.test(sample)) {
    return false
  }
  return true
}

export function processUploadedBytes(buf: Uint8Array, opts?: { allowAudio?: boolean; maxAudioBytes?: number }): {
  ok: true
  sniffed: SniffedFile
  cleaned: Uint8Array
  exifStripped: boolean
} | { ok: false; message: string } {
  const allowAudio = opts?.allowAudio !== false
  const maxAudio = opts?.maxAudioBytes ?? MAX_AUDIO_BYTES
  const sniffed = sniffFileMagic(buf)
  if (!sniffed || (sniffed.kind === 'audio' && !allowAudio)) {
    return {
      ok: false,
      message: allowAudio
        ? 'Unsupported file type. Upload a JPG, PNG, WebP, HEIC/HEIF image, a PDF, or an MP3/M4A/WAV/WebM/OGG audio file.'
        : 'Unsupported file type. Upload a JPG, PNG, WebP, HEIC/HEIF image or a PDF.',
    }
  }
  if (sniffed.kind === 'image' && buf.length > MAX_IMAGE_BYTES) {
    return { ok: false, message: 'Image exceeds the 15 MB per-file limit.' }
  }
  if (sniffed.kind === 'pdf' && buf.length > MAX_PDF_BYTES) {
    return { ok: false, message: 'PDF exceeds the 25 MB per-file limit.' }
  }
  if (sniffed.kind === 'audio' && buf.length > maxAudio) {
    return { ok: false, message: `Audio file exceeds the ${Math.round(maxAudio / (1024 * 1024))} MB per-file limit.` }
  }
  if (sniffed.kind === 'pdf') {
    if (!isPdfSafe(buf)) {
      return { ok: false, message: 'This PDF contains embedded scripts or launch actions and cannot be uploaded.' }
    }
    return { ok: true, sniffed, cleaned: buf, exifStripped: false }
  }
  if (sniffed.kind === 'audio') {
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
