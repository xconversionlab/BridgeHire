'use client'

import { useState, useRef } from 'react'
import { X, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { SKILL_VOCABULARY } from '@/lib/constants'
import { cn } from '@/lib/utils'

export function SkillsInput({
  value,
  onChange,
  placeholder = 'Type a skill and press Enter',
  max = 40,
}: {
  value: string[]
  onChange: (skills: string[]) => void
  placeholder?: string
  max?: number
}) {
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const suggestions = input.trim().length >= 1
    ? SKILL_VOCABULARY.filter(
        (s) => s.toLowerCase().includes(input.toLowerCase()) && !value.some((v) => v.toLowerCase() === s.toLowerCase()),
      ).slice(0, 6)
    : []

  function add(skill: string) {
    const clean = skill.trim()
    if (!clean || value.length >= max) return
    if (value.some((v) => v.toLowerCase() === clean.toLowerCase())) {
      setInput('')
      return
    }
    onChange([...value, clean])
    setInput('')
    inputRef.current?.focus()
  }

  function remove(skill: string) {
    onChange(value.filter((s) => s !== skill))
  }

  return (
    <div>
      <div className="relative">
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(input)
            } else if (e.key === 'Backspace' && !input && value.length) {
              remove(value[value.length - 1]!)
            }
          }}
          placeholder={placeholder}
        />
        {suggestions.length > 0 && (
          <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border bg-popover shadow-pop">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
              >
                <Plus className="h-3.5 w-3.5 text-muted-foreground" /> {s}
              </button>
            ))}
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {value.map((skill) => (
            <Badge key={skill} variant="default" className={cn('gap-1 py-1 font-normal')}>
              {skill}
              <button type="button" onClick={() => remove(skill)} className="ml-0.5 rounded-full hover:bg-primary/20">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-xs text-muted-foreground">{value.length}/{max} skills</p>
    </div>
  )
}

/** Simpler comma/enter chip input for locations. */
export function ChipInput({
  value,
  onChange,
  placeholder,
  max = 8,
}: {
  value: string[]
  onChange: (items: string[]) => void
  placeholder?: string
  max?: number
}) {
  const [input, setInput] = useState('')
  function add(v: string) {
    const clean = v.trim()
    if (!clean || value.length >= max || value.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setInput('')
      return
    }
    onChange([...value, clean])
    setInput('')
  }
  return (
    <div>
      <Input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            add(input)
          }
        }}
        placeholder={placeholder}
      />
      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {value.map((item) => (
            <Badge key={item} variant="neutral" className="gap-1 py-1 font-normal">
              {item}
              <button type="button" onClick={() => onChange(value.filter((x) => x !== item))} className="ml-0.5 rounded-full hover:bg-black/10">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
