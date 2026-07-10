"use client"
import { Toaster as Sonner } from 'sonner'

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      toastOptions={{
        classNames: {
          toast: 'group rounded-lg border border-border bg-white text-foreground shadow-pop',
          description: 'text-muted-foreground',
          actionButton: 'bg-primary text-primary-foreground',
          cancelButton: 'bg-muted text-muted-foreground',
          error: 'border-red-200',
          success: 'border-emerald-200',
        },
      }}
    />
  )
}
