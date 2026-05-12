import { ipcMain, dialog, app, type OpenDialogOptions } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import { v4 as uuidv4 } from 'uuid'

const MAX_FILE_SIZE = 50 * 1024 * 1024

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.csv': 'text/csv',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.ts': 'text/typescript',
  '.tsx': 'text/typescript',
  '.jsx': 'text/javascript',
  '.py': 'text/x-python',
  '.java': 'text/x-java',
  '.cpp': 'text/x-c++src',
  '.c': 'text/x-csrc',
  '.go': 'text/x-go',
  '.rs': 'text/x-rust',
  '.zip': 'application/zip',
  '.rar': 'application/vnd.rar',
  '.7z': 'application/x-7z-compressed',
  '.tar': 'application/x-tar',
  '.gz': 'application/gzip',
}

function getUploadsDir(): string {
  return path.join(app.getPath('userData'), 'uploads')
}

function ensureUploadsDir(): void {
  const uploadsDir = getUploadsDir()
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true })
  }
}

function detectMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  return MIME_TYPES[ext] || 'application/octet-stream'
}

// Prevents path traversal attacks - resolved path must stay within uploads directory
function isPathSafe(relativePath: string): boolean {
  const uploadsDir = getUploadsDir()
  const resolved = path.resolve(uploadsDir, relativePath)
  const relative = path.relative(uploadsDir, resolved)
  return !relative.startsWith('..') && !path.isAbsolute(relative)
}

function getAbsolutePath(relativePath: string): string {
  return path.join(getUploadsDir(), relativePath)
}

export interface FileSelectResult {
  filePath: string
  fileName: string
  fileSize: number
  mimeType: string
}

export interface FileUploadResult {
  relativePath: string
  fileName: string
  fileSize: number
  mimeType: string
}

export function registerFileHandlers(): void {
  ipcMain.handle('dialog:selectFile', async (_, options?: OpenDialogOptions): Promise<FileSelectResult | null> => {
    const dialogOptions: OpenDialogOptions = {
      properties: ['openFile'],
      ...options,
    }

    const result = await dialog.showOpenDialog(dialogOptions)

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    const filePath = result.filePaths[0]
    const stats = fs.statSync(filePath)
    const fileName = path.basename(filePath)
    const mimeType = detectMimeType(filePath)

    return {
      filePath,
      fileName,
      fileSize: stats.size,
      mimeType,
    }
  })

  ipcMain.handle('files:upload', async (_, taskId: string, sourcePath: string): Promise<FileUploadResult> => {
    if (!fs.existsSync(sourcePath)) {
      throw new Error('Source file not found')
    }

    const stats = fs.statSync(sourcePath)

    if (stats.size > MAX_FILE_SIZE) {
      throw new Error(`File size exceeds maximum limit of ${MAX_FILE_SIZE / (1024 * 1024)}MB`)
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(taskId)) {
      throw new Error('Invalid task ID format')
    }

    ensureUploadsDir()

    const taskDir = path.join(getUploadsDir(), taskId)
    if (!fs.existsSync(taskDir)) {
      fs.mkdirSync(taskDir, { recursive: true })
    }

    const originalName = path.basename(sourcePath)
    const ext = path.extname(originalName)
    const uniqueName = `${uuidv4()}${ext}`
    const destPath = path.join(taskDir, uniqueName)

    await fs.promises.copyFile(sourcePath, destPath)

    const relativePath = path.join(taskId, uniqueName)
    const mimeType = detectMimeType(sourcePath)

    return {
      relativePath: relativePath.replace(/\\/g, '/'),
      fileName: originalName,
      fileSize: stats.size,
      mimeType,
    }
  })

  ipcMain.handle('files:delete', async (_, relativePath: string): Promise<void> => {
    if (!isPathSafe(relativePath)) {
      throw new Error('Invalid file path')
    }

    const absolutePath = getAbsolutePath(relativePath)

    if (!fs.existsSync(absolutePath)) {
      throw new Error('File not found')
    }

    fs.unlinkSync(absolutePath)

    const taskDir = path.dirname(absolutePath)
    if (fs.existsSync(taskDir)) {
      const files = fs.readdirSync(taskDir)
      if (files.length === 0) {
        fs.rmdirSync(taskDir)
      }
    }
  })

  ipcMain.handle('files:getUrl', async (_, relativePath: string): Promise<string> => {
    if (!isPathSafe(relativePath)) {
      throw new Error('Invalid file path')
    }

    const absolutePath = getAbsolutePath(relativePath)

    if (!fs.existsSync(absolutePath)) {
      throw new Error('File not found')
    }

    return `file://${absolutePath.replace(/\\/g, '/')}`
  })
}
