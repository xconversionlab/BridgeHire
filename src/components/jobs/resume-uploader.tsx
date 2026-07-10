'use client'

import { useState, useRef } from 'react'
import { toast } from 'sonner'
import { Upload, FileText, Loader2, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api, ApiClientError } from '@/lib/api'
import { cn } from '@/lib/utils'

export interface ParsedResumeData {
  name?: string
  email?: string
  phone?: string
  headline?: string
  summary?: string
  skills: string[]
  experienceYears?: number
  locations: string[]
  education?: string
}

export function ResumeUploader({
  currentFileName,
  onParsed,
}: {
  currentFileName?: string | null
  onParsed?: (data: ParsedResumeData | null, status: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [result, setResult] = useState<{ status: string; parsed: ParsedResumeData | null } | null>(null)
  const [fileName, setFileName] = useState(currentFileName ?? null)

  async function handleFile(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File too large', { description: 'Maximum resume size is 5 MB.' })
      return
    }
    const okType = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword']
    if (!okType.includes(file.type)) {
      toast.error('Unsupported file', { description: 'Upload a PDF or Word document.' })
      return
    }
    setUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await api.upload<{ parseStatus: string; parsed: ParsedResumeData | null; failReason: string | null }>('/api/upload/resume', form)
      setFileName(file.name)
      setResult({ status: res.parseStatus, parsed: res.parsed })
      onParsed?.(res.parsed, res.parseStatus)
      if (res.parseStatus === 'PARSED') {
        toast.success('Resume uploaded & parsed', { description: 'We’ve pre-filled what we could find. Review below.' })
      } else {
        toast.success('Resume uploaded', { description: 'We couldn’t auto-read it — please fill your details manually.' })
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0])
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors',
          dragOver ? 'border-primary bg-accent/40' : 'border-border hover:border-primary/40 hover:bg-muted/40',
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="mt-3 text-sm font-medium">Uploading & reading your resume…</p>
          </>
        ) : fileName ? (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <FileText className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">{fileName}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Click or drop a new file to replace</p>
          </>
        ) : (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Upload className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">Drop your resume here, or click to browse</p>
            <p className="mt-0.5 text-xs text-muted-foreground">PDF or Word · up to 5 MB</p>
          </>
        )}
      </div>

      {result && (
        <div className={cn(
          'mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-sm',
          result.status === 'PARSED' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700',
        )}>
          {result.status === 'PARSED' ? <Sparkles className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {result.status === 'PARSED' ? 'Details extracted — review and edit below.' : 'Couldn’t auto-read — enter your details manually.'}
        </div>
      )}
    </div>
  )
}
