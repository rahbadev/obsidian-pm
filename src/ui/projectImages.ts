import { App, TFile, normalizePath } from 'obsidian'
import type { Project } from '@dotpm/core'

export type ProjectImageKind = 'icon' | 'cover'

const SIZES: Record<ProjectImageKind, [number, number]> = {
  icon: [64, 64],
  cover: [1280, 400]
}

/** The vault folder that holds uploaded project images, beside the project note. */
function assetsFolder(project: Project): string {
  const folder = project.filePath.includes('/')
    ? project.filePath.slice(0, project.filePath.lastIndexOf('/'))
    : ''
  return normalizePath(folder ? `${folder}/_assets` : '_assets')
}

function pickImage(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = activeDocument.createElement('input') as HTMLInputElement
    input.type = 'file'
    input.accept = 'image/*'
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true })
    input.addEventListener('cancel', () => resolve(null), { once: true })
    input.click()
  })
}

/** Center-crops the image to the target size and encodes it as a small WebP. */
async function compress(file: File, [width, height]: [number, number]): Promise<ArrayBuffer> {
  const bitmap = await createImageBitmap(file)
  const canvas = activeDocument.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    return new ArrayBuffer(0)
  }
  const scale = Math.max(width / bitmap.width, height / bitmap.height)
  const drawWidth = bitmap.width * scale
  const drawHeight = bitmap.height * scale
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82))
  return blob ? blob.arrayBuffer() : new ArrayBuffer(0)
}

/**
 * Asks for an image, shrinks it hard and writes it to the project's `_assets` folder.
 * Returns the vault path, or null when the user cancels.
 */
export async function uploadProjectImage(
  app: App,
  project: Project,
  kind: ProjectImageKind
): Promise<string | null> {
  const file = await pickImage()
  if (!file) return null
  const data = await compress(file, SIZES[kind])
  if (!data.byteLength) return null
  const dir = assetsFolder(project)
  const path = normalizePath(`${dir}/${project.id}-${kind}.webp`)
  if (!app.vault.getAbstractFileByPath(dir)) await app.vault.createFolder(dir).catch(() => undefined)
  const existing = app.vault.getAbstractFileByPath(path)
  if (existing instanceof TFile) await app.vault.modifyBinary(existing, data)
  else await app.vault.createBinary(path, data)
  return path
}

/** Removes an uploaded image, but never a file outside the plugin's `_assets` folder. */
export async function deleteProjectImage(app: App, path: string | undefined): Promise<void> {
  if (!path || !path.includes('/_assets/')) return
  const file = app.vault.getAbstractFileByPath(path)
  if (file instanceof TFile) await app.vault.delete(file)
}
