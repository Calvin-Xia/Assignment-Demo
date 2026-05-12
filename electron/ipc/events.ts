import { BrowserWindow } from 'electron'
import type { Task, Assignment, Member } from '../db/schema'

export interface AppEventMap {
  'task:created': Task
  'task:updated': Task
  'task:deleted': { id: string; assignmentId: string }
  'assignment:created': Assignment
  'assignment:updated': Assignment
  'assignment:deleted': { id: string }
  'member:updated': Member
}

export type AppEventType = keyof AppEventMap

export interface AppEvent<T extends AppEventType = AppEventType> {
  type: T
  payload: AppEventMap[T]
  senderId: number
  timestamp: number
}

const EVENT_CHANNEL = 'app:event'

/** Broadcast an event to all renderer windows, excluding the sender. */
export function broadcastToRenderers<T extends AppEventType>(
  type: T,
  payload: AppEventMap[T],
  senderWebContentsId?: number
): void {
  const event: AppEvent<T> = {
    type,
    payload,
    senderId: senderWebContentsId ?? -1,
    timestamp: Math.floor(Date.now() / 1000),
  }

  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    if (win.isDestroyed()) continue
    if (senderWebContentsId !== undefined && win.webContents.id === senderWebContentsId) continue
    if (!win.webContents.isLoadingMainFrame()) {
      win.webContents.send(EVENT_CHANNEL, event)
    }
  }
}
