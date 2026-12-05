import type { Res } from '@/api/types'
import { MAX_PHOTO_BYTES, type PickedPhoto } from '@/lib/photoTypes'
import { supabase } from './client'
import { rpc, syncDirectory } from './remoteTherapists'

const BUCKET = 'therapist-photos'
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const
const OFFLINE = 'We couldn’t reach Echo. Check your connection and try again.'

/**
 * Sets, or with null clears, the signed-in therapist's profile picture. The file goes into their own folder, then the server is
 * told to point their profile at it (it checks the folder and that the file exists). The old file is deleted afterwards.
 */
export async function setTherapistPhoto(photo: PickedPhoto | null): Promise<Res> {
  let path: string | null = null
  if (photo) {
    const { data: u } = await supabase().auth.getUser()
    const uid = u?.user?.id
    if (!uid) return { ok: false, error: 'Sign in first.' }
    let body: Blob | ArrayBuffer
    try {
      body = photo.blob ?? (await (await fetch(photo.uri)).arrayBuffer())
    } catch {
      return { ok: false, error: 'We couldn’t read that picture. Try choosing it again.' }
    }
    const size = body instanceof ArrayBuffer ? body.byteLength : body.size
    if (size <= 0 || size > MAX_PHOTO_BYTES) return { ok: false, error: 'That picture is too big. Choose one under 2 MB.' }
    path = `${uid}/photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${EXT[photo.mime]}`
    const up = await supabase().storage.from(BUCKET).upload(path, body, { contentType: photo.mime, upsert: false })
    if (up.error) return { ok: false, error: OFFLINE }
  }
  const r = await rpc('portal_set_photo', { p_path: path })
  if (!r.ok) {
    if (path) void supabase().storage.from(BUCKET).remove([path])
    return { ok: false, error: r.error, code: r.code }
  }
  if (typeof r.old === 'string' && r.old) void supabase().storage.from(BUCKET).remove([r.old])
  await syncDirectory()
  return { ok: true, value: undefined }
}
