import { Platform } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { MAX_PHOTO_BYTES, type PickedPhoto } from './photoTypes'

const MAX_SIDE = 1024

/** On the website the browser gives the original file, so it is shrunk to a sensible size first. */
async function shrinkOnWeb(uri: string): Promise<PickedPhoto | null> {
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new window.Image()
      i.onload = () => ok(i)
      i.onerror = no
      i.src = uri
    })
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
    return blob ? { uri: URL.createObjectURL(blob), mime: 'image/jpeg', size: blob.size, blob } : null
  } catch {
    return null
  }
}

/** Opens the photo library. Returns null when the person cancels, or an error to show. */
export async function pickPhoto(): Promise<{ photo: PickedPhoto } | { error: string } | null> {
  if (Platform.OS !== 'web') {
    const allowed = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!allowed.granted) return { error: 'Echo needs permission to see your photos. You can allow it in your phone’s settings.' }
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 5], quality: 0.7 })
  if (r.canceled || !r.assets[0]) return null
  const a = r.assets[0]
  let photo: PickedPhoto | null
  if (Platform.OS === 'web') photo = await shrinkOnWeb(a.uri)
  else {
    const mime = a.mimeType === 'image/png' || a.mimeType === 'image/webp' ? a.mimeType : 'image/jpeg'
    photo = { uri: a.uri, mime, size: a.fileSize ?? 0 }
  }
  if (!photo) return { error: 'We couldn’t read that picture. Try another.' }
  // On a phone the size is only known after it is read, so the upload checks it again.
  if (photo.size > MAX_PHOTO_BYTES) return { error: 'That picture is too big. Choose one under 2 MB.' }
  return { photo }
}
