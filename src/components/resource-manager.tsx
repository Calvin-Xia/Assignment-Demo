import { useState, useCallback, useEffect } from 'react'
import {
  Link,
  File,
  FileImage,
  FileText,
  FileCode,
  FileSpreadsheet,
  Trash2,
  ExternalLink,
  Plus,
  FolderOpen,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { FileUpload } from '@/components/file-upload'
import { useTasks } from '@/hooks/use-tasks'
import type { Resource } from '@/types/api'
import type { FileUploadResult } from '@/types/electron'

interface ResourceManagerProps {
  taskId: string
  resources: Resource[]
  onResourcesChange: (resources: Resource[]) => void
  className?: string
}

type TabType = 'links' | 'files'

import { IMAGE_MIME_PREFIX, CODE_EXTENSIONS, SPREADSHEET_EXTENSIONS, TEXT_MIME_TYPES } from '@/lib/file-constants'

function getResourceIcon(resource: Resource) {
  const mime = resource.mimeType ?? ''
  if (mime.startsWith(IMAGE_MIME_PREFIX)) return FileImage
  if (TEXT_MIME_TYPES.some((t) => mime.includes(t) || mime.startsWith('text/'))) return FileText
  if (SPREADSHEET_EXTENSIONS.some((ext) => mime.includes(ext.replace('.', '')))) return FileSpreadsheet
  if (CODE_EXTENSIONS.some((ext) => mime.includes(ext.replace('.', '')))) return FileCode
  if (resource.type === 'link') return Link
  return File
}

function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export function ResourceManager({
  taskId,
  resources,
  onResourcesChange,
  className,
}: ResourceManagerProps) {
  const { addResource, removeResource } = useTasks()
  const [activeTab, setActiveTab] = useState<TabType>('links')
  const [linkName, setLinkName] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [isAddingLink, setIsAddingLink] = useState(false)
  const [isRemoving, setIsRemoving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [imagePreviewUrls, setImagePreviewUrls] = useState<Record<string, string>>({})
  const [previewLoading, setPreviewLoading] = useState<Record<string, boolean>>({})

  const linkResources = resources.filter((r) => r.type === 'link')
  const fileResources = resources.filter((r) => r.type !== 'link')

  useEffect(() => {
    let cancelled = false
    const loadPreviews = async () => {
      for (const resource of fileResources) {
        if (
          resource.mimeType?.startsWith(IMAGE_MIME_PREFIX) &&
          resource.filePath &&
          !imagePreviewUrls[resource.id]
        ) {
          setPreviewLoading((prev) => ({ ...prev, [resource.id]: true }))
          try {
            const url = await window.api.getFileUrl(resource.filePath)
            if (!cancelled) {
              setImagePreviewUrls((prev) => ({ ...prev, [resource.id]: url }))
            }
          } catch {
          } finally {
            if (!cancelled) {
              setPreviewLoading((prev) => ({ ...prev, [resource.id]: false }))
            }
          }
        }
      }
    }
    loadPreviews()
    return () => {
      cancelled = true
    }
  }, [fileResources, imagePreviewUrls])

  const handleAddLink = useCallback(async () => {
    const name = linkName.trim()
    let url = linkUrl.trim()
    if (!name || !url) return

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url
    }

    setIsAddingLink(true)
    setError(null)
    try {
      const resource = await addResource(taskId, name, url, 'link')
      onResourcesChange([...resources, resource])
      setLinkName('')
      setLinkUrl('')
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加链接失败')
    } finally {
      setIsAddingLink(false)
    }
  }, [taskId, linkName, linkUrl, resources, addResource, onResourcesChange])

  const handleRemoveResource = useCallback(
    async (resourceId: string) => {
      setIsRemoving(resourceId)
      setError(null)
      try {
        await removeResource(resourceId)
        onResourcesChange(resources.filter((r) => r.id !== resourceId))
      } catch (err) {
        setError(err instanceof Error ? err.message : '删除资源失败')
      } finally {
        setIsRemoving(null)
      }
    },
    [resources, removeResource, onResourcesChange]
  )

  const handleFileUploadComplete = useCallback(
    async (file: FileUploadResult) => {
      setError(null)
      try {
        const resource = await window.api.createResource({
          taskId,
          name: file.fileName,
          url: null,
          filePath: file.relativePath,
          fileSize: file.fileSize,
          mimeType: file.mimeType,
          type: 'file',
        })
        onResourcesChange([...resources, resource])
      } catch (err) {
        setError(err instanceof Error ? err.message : '保存文件资源失败')
      }
    },
    [taskId, resources, onResourcesChange]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleAddLink()
      }
    },
    [handleAddLink]
  )

  const tabs: { key: TabType; label: string; count: number }[] = [
    { key: 'links', label: '链接', count: linkResources.length },
    { key: 'files', label: '文件', count: fileResources.length },
  ]

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              activeTab === tab.key
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
            {tab.count > 0 && (
              <Badge variant="secondary" className="h-5 min-w-5 px-1 text-[10px]">
                {tab.count}
              </Badge>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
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

      {activeTab === 'links' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="名称"
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              className="flex-1"
              disabled={isAddingLink}
            />
            <Input
              placeholder="URL"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              className="flex-[2]"
              disabled={isAddingLink}
              onKeyDown={handleKeyDown}
            />
            <Button
              variant="outline"
              size="icon"
              onClick={handleAddLink}
              disabled={!linkName.trim() || !linkUrl.trim() || isAddingLink}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {linkResources.length > 0 ? (
            <div className="space-y-1.5">
              {linkResources.map((resource) => (
                <div
                  key={resource.id}
                  className="flex items-center justify-between group px-3 py-2 rounded-md bg-muted/50 hover:bg-muted/80 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Link className="h-4 w-4 text-muted-foreground shrink-0" />
                    <a
                      href={resource.url ?? '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline truncate"
                    >
                      {resource.name}
                    </a>
                    <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => handleRemoveResource(resource.id)}
                    disabled={isRemoving === resource.id}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Link className="h-8 w-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">暂无链接资源</p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                添加参考链接、文档网址等
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'files' && (
        <div className="space-y-3">
          <FileUpload taskId={taskId} onUploadComplete={handleFileUploadComplete} />

          {fileResources.length > 0 ? (
            <div className="space-y-2">
              {fileResources.map((resource) => {
                const Icon = getResourceIcon(resource)
                const isImage = resource.mimeType?.startsWith(IMAGE_MIME_PREFIX)
                const previewUrl = imagePreviewUrls[resource.id]
                const isLoadingPreview = previewLoading[resource.id]

                return (
                  <div
                    key={resource.id}
                    className="rounded-md border overflow-hidden"
                  >
                    {isImage && (
                      <div className="relative bg-muted/30 flex items-center justify-center max-h-40 overflow-hidden">
                        {isLoadingPreview ? (
                          <div className="h-24 flex items-center justify-center">
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary" />
                          </div>
                        ) : previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={resource.name}
                            className="max-h-40 w-auto object-contain"
                          />
                        ) : (
                          <div className="h-20 flex items-center justify-center">
                            <FileImage className="h-8 w-8 text-muted-foreground/40" />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-3 px-3 py-2 group">
                      <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{resource.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(resource.fileSize)}
                          {resource.mimeType && (
                            <span className="ml-1.5 opacity-70">
                              {resource.mimeType.split('/').pop()}
                            </span>
                          )}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleRemoveResource(resource.id)}
                        disabled={isRemoving === resource.id}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <FolderOpen className="h-8 w-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">暂无文件资源</p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                上传图片、文档、代码文件等
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
