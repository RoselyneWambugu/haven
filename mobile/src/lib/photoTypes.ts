/** A picture chosen from the device, ready to upload. */
export interface PickedPhoto { uri: string; mime: 'image/jpeg' | 'image/png' | 'image/webp'; size: number; blob?: Blob }

/** The largest picture a therapist can upload. The server's folder enforces the same limit. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024
