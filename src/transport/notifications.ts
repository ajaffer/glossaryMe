// Worker → surfaces broadcasts: the glossary changed (re-query) and per-capture progress (show live
// status). Sent fire-and-forget so open surfaces refresh/animate instead of showing a stale snapshot.

import type { CaptureProgress } from '@/domain/models'

const GLOSSARY_CHANGED = 'GLOSSARY_CHANGED'
const CAPTURE_PROGRESS = 'CAPTURE_PROGRESS'

interface ChangeNotice {
  type: typeof GLOSSARY_CHANGED
}

interface ProgressNotice {
  type: typeof CAPTURE_PROGRESS
  progress: CaptureProgress
}

/** Broadcast that glossary data changed. No-op if no surface is listening. */
export function broadcastGlossaryChanged(): void {
  void browser.runtime.sendMessage({ type: GLOSSARY_CHANGED } satisfies ChangeNotice).catch(() => {})
}

/** Subscribe to change broadcasts; returns an unsubscribe function. */
export function onGlossaryChanged(cb: () => void): () => void {
  const listener = (message: unknown) => {
    if ((message as ChangeNotice)?.type === GLOSSARY_CHANGED) cb()
  }
  browser.runtime.onMessage.addListener(listener)
  return () => browser.runtime.onMessage.removeListener(listener)
}

/** Broadcast a capture-progress stage. No-op if no surface is listening. */
export function broadcastCaptureProgress(progress: CaptureProgress): void {
  void browser.runtime
    .sendMessage({ type: CAPTURE_PROGRESS, progress } satisfies ProgressNotice)
    .catch(() => {})
}

/** Subscribe to capture-progress updates; returns an unsubscribe function. */
export function onCaptureProgress(cb: (progress: CaptureProgress) => void): () => void {
  const listener = (message: unknown) => {
    const notice = message as ProgressNotice
    if (notice?.type === CAPTURE_PROGRESS) cb(notice.progress)
  }
  browser.runtime.onMessage.addListener(listener)
  return () => browser.runtime.onMessage.removeListener(listener)
}
