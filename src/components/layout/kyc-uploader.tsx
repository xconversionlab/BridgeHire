'use client'

import { useState, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Upload, FileText, Loader2, Trash2, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { api, ApiClientError } from '@/lib/api'
import { KYC_DOC_TYPES } from '@/lib/constants'
import { cn } from '@/lib/utils'

interface KycDoc {
  id: string
  type: string
  fileName: string
  createdAt: string
}

export function KycUploader({ documents, onChange }: { documents: KycDoc[]; onChange: () => void }) {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [docType, setDocType] = useState<string>(KYC_DOC_TYPES[0]!.value)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  async function handleFile(file: File) {
    if (file.size > 8 * 1024 * 1024) {
      toast.error('File too large', { description: 'Maximum document size is 8 MB.' })
      return
    }
    setUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('type', docType)
      await api.upload('/api/org/kyc', form)
      toast.success('Document uploaded')
      onChange()
      qc.invalidateQueries({ queryKey: ['org'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function remove(id: string) {
    try {
      await api.del(`/api/org/kyc/${id}`)
      toast.success('Document removed')
      onChange()
      qc.invalidateQueries({ queryKey: ['org'] })
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'Could not remove')
    }
  }

  return (
    <div className="space-y-4">
      {/* Uploaded docs */}
      {documents.length > 0 && (
        <div className="space-y-2">
          {documents.map((doc) => {
            const label = KYC_DOC_TYPES.find((t) => t.value === doc.type)?.label ?? doc.type
            return (
              <div key={doc.id} className="flex items-center justify-between rounded-lg border p-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{label}</p>
                    <p className="text-xs text-muted-foreground">{doc.fileName}</p>
                  </div>
                </div>
                <Button size="icon-sm" variant="ghost" onClick={() => remove(doc.id)} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {/* Upload control */}
      <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Document type</label>
          <Select value={docType} onValueChange={setDocType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {KYC_DOC_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <input ref={inputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]) }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors',
            dragOver ? 'border-primary bg-accent/40' : 'border-border hover:border-primary/40',
          )}
        >
          {uploading ? (
            <><Loader2 className="h-6 w-6 animate-spin text-primary" /><p className="mt-2 text-sm">Uploading…</p></>
          ) : (
            <>
              <Upload className="h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">Upload document</p>
              <p className="text-xs text-muted-foreground">PDF or image · up to 8 MB</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
