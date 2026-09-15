import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

interface CopyButtonProps {
  value: string
  label?: string
  className?: string
  variant?: 'default' | 'outline' | 'ghost' | 'secondary'
}

export function CopyButton({
  value,
  label = '复制',
  className,
  variant = 'outline',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // 非安全上下文下剪贴板不可用；值本身仍显示在页面上
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      onClick={handleCopy}
      className={cn(className)}
    >
      {copied ? (
        <>
          <Check className="mr-1 h-4 w-4" />
          已复制
        </>
      ) : (
        <>
          <Copy className="mr-1 h-4 w-4" />
          {label}
        </>
      )}
    </Button>
  )
}
