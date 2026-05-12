import { useState, useCallback, useRef, useEffect } from 'react'
import {
  Upload,
  File,
  FileImage,
  FileText,
  FileCode,
  FileSpreadsheet,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { FileSelectResult, FileUploadResult } from '@/types/electron'

interface UploadedFile {
  id: string
  name: string
  size: number
  mimeType: string
  relativePath: string
  status: 'uploading' | 'complete' | 'error'
  error?: string
  progress: number
}

interface FileUploadProps {
  taskId: string
  onUploadComplete?: (file: FileUploadResult) => void
  maxSizeMB?: number
  acceptedTypes?: string[]
  className?: string
}

import { IMAGE_MIME_PREFIX, CODE_EXTENSIONS, SPREADSHEET_EXTENSIONS, TEXT_MIME_TYPES } from '@/lib/file-constants'

function getFileIcon(mimeType: string): typeof File {
  if (mimeType.startsWith(IMAGE_MIME_PREFIX)) return FileImage
  if (TEXT_MIME_TYPES.some((t) => mimeType.includes(t) || mimeType.startsWith('text/'))) return FileText
  if (SPREADSHEET_EXTENSIONS.some((ext) => mimeType.includes(ext.replace('.', '')))) return FileSpreadsheet
  if (CODE_EXTENSIONS.some((ext) => mimeType.includes(ext.replace('.', '')))) return FileCode
  return File
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

function getExtFromName(fileName: string): string {
  const idx = fileName.lastIndexOf('.')
  return idx >= 0 ? fileName.substring(idx).toLowerCase() : ''
}

export function FileUpload({
  taskId,
  onUploadComplete,
  maxSizeMB = 50,
  acceptedTypes,
  className,
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [error, setError] = useState<string | null>(null)
  const dragCounter = useRef(0)

  const validateFile = useCallback(
    (fileName: string, fileSize: number, mimeType: string): string | null => {
      if (fileSize > maxSizeMB * 1024 * 1024) {
        return `文件大小超过 ${maxSizeMB}MB 限制`
      }
      if (acceptedTypes && acceptedTypes.length > 0) {
        const ext = getExtFromName(fileName)
        const isAccepted = acceptedTypes.some(
          (t) => t.toLowerCase() === ext || t.toLowerCase() === mimeType
        )
        if (!isAccepted) {
          return `不支持的文件类型: ${ext || mimeType}`
        }
      }
      return null
    },
    [maxSizeMB, acceptedTypes]
  )

  const uploadFile = useCallback(
    async (
      sourcePath: string,
      fileName: string,
      fileSize: number,
      mimeType: string
    ) => {
      const tempId = crypto.randomUUID()
      const newFile: UploadedFile = {
        id: tempId,
        name: fileName,
        size: fileSize,
        mimeType,
        relativePath: '',
        status: 'uploading',
        progress: 0,
      }
      setFiles((prev) => [...prev, newFile])
      setError(null)

      const progressInterval = setInterval(() => {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === tempId && f.progress < 90
              ? { ...f, progress: f.progress + 15 }
              : f
          )
        )
      }, 150)

      try {
        const result = await window.api.uploadFile(taskId, sourcePath)
        clearInterval(progressInterval)
        setFiles((prev) =>
          prev.map((f) =>
            f.id === tempId
              ? {
                  ...f,
                  relativePath: result.relativePath,
                  name: result.fileName,
                  size: result.fileSize,
                  mimeType: result.mimeType,
                  status: 'complete',
                  progress: 100,
                }
              : f
          )
        )
        onUploadComplete?.(result)
      } catch (err) {
        clearInterval(progressInterval)
        const message = err instanceof Error ? err.message : '上传失败'
        setFiles((prev) =>
          prev.map((f) =>
            f.id === tempId
              ? { ...f, status: 'error', error: message, progress: 0 }
              : f
          )
        )
        setError(message)
      }
    },
    [taskId, onUploadComplete]
  )

  const handleSelectFile = useCallback(async () => {
    try {
      const result: FileSelectResult | null = await window.api.selectFile()
      if (!result) return

      const validationError = validateFile(
        result.fileName,
        result.fileSize,
        result.mimeType
      )
      if (validationError) {
        setError(validationError)
        return
      }

      await uploadFile(
        result.filePath,
        result.fileName,
        result.fileSize,
        result.mimeType
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : '选择文件失败')
    }
  }, [validateFile, uploadFile])

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounter.current += 1
    if (dragCounter.current === 1) {
      setIsDragging(true)
    }
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounter.current -= 1
    if (dragCounter.current === 0) {
      setIsDragging(false)
    }
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      dragCounter.current = 0
      setIsDragging(false)

      const droppedFiles = Array.from(e.dataTransfer.files)
      for (const droppedFile of droppedFiles) {
        const electronFile = droppedFile as File & { path?: string }
        const filePath = electronFile.path
        if (!filePath) continue

        const mimeType = droppedFile.type || 'application/octet-stream'
        const validationError = validateFile(
          droppedFile.name,
          droppedFile.size,
          mimeType
        )
        if (validationError) {
          setError(validationError)
          continue
        }

        await uploadFile(filePath, droppedFile.name, droppedFile.size, mimeType)
      }
    },
    [validateFile, uploadFile]
  )

  const handleRemoveFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }, [])

  useEffect(() => {
    return () => {
      dragCounter.current = 0
    }
  }, [])

  return (
    <div className={cn('space-y-3', className)}>
      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleSelectFile}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleSelectFile()
          }
        }}
        className={cn(
          'relative flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 cursor-pointer transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-muted-foreground/25 hover:border-muted-foreground/50 hover:bg-muted/30'
        )}
      >
        <Upload
          className={cn(
            'h-8 w-8 transition-colors',
            isDragging ? 'text-primary' : 'text-muted-foreground'
          )}
        />
        <div className="text-center">
          <p className="text-sm font-medium">
            {isDragging ? '释放以上传文件' : '点击或拖拽文件到此处'}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            最大 {maxSizeMB}MB
            {acceptedTypes && acceptedTypes.length > 0 && (
              <span> · {acceptedTypes.join(', ')}</span>
            )}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5 shrink-0"
            onClick={() => setError(null)}
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
      )}

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file) => {
            const Icon = getFileIcon(file.mimeType)
            return (
              <div
                key={file.id}
                className={cn(
                  'flex items-center gap-3 rounded-md border px-3 py-2',
                  file.status === 'error' && 'border-destructive/50'
                )}
              >
                <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted-foreground">
                      {formatFileSize(file.size)}
                    </span>
                    {file.status === 'uploading' && (
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
                          style={{ width: `${Math.min(file.progress, 100)}%` }}
                        />
                      </div>
                    )}
                    {file.status === 'complete' && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                    )}
                    {file.status === 'error' && (
                      <span className="text-xs text-destructive">
                        {file.error}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() => handleRemoveFile(file.id)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
