import { App, Platform } from 'obsidian'
import { type PMSettings, isImagePath } from '@dotpm/core'
import type { GlyphSpec } from '@dotpm/ui'

export function saveShortcutLabel(modifier: PMSettings['editorSaveModifier']): string {
  if (modifier === 'Shift') return 'Shift+Enter'
  return Platform.isMacOS ? 'Cmd+Enter' : 'Ctrl+Enter'
}

/** The URL an `<img>` needs to show a vault image path. */
export function imageUrl(app: App, path: string): string {
  return app.vault.adapter.getResourcePath(path)
}

/** A project icon in the form `renderGlyph` takes, resolving an uploaded image to a vault URL. */
export function projectGlyph(app: App, icon: string, color: string): GlyphSpec {
  if (isImagePath(icon)) return { iconUrl: imageUrl(app, icon), color }
  return { icon, color }
}
