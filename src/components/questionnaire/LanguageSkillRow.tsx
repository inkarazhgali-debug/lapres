"use client"

import { useState } from "react"
import { Check, ChevronsUpDown, X } from "lucide-react"

import { PROFICIENCIES, type Proficiency } from "@/lib/schemas"
import PillSelector from "@/components/questionnaire/PillSelector"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"

/** Common world languages for the searchable combobox. */
const COMMON_LANGUAGES = [
  "Arabic", "Bengali", "Chinese (Cantonese)", "Chinese (Mandarin)",
  "Czech", "Danish", "Dutch", "English", "Finnish", "French",
  "German", "Greek", "Hebrew", "Hindi", "Hungarian", "Indonesian",
  "Italian", "Japanese", "Korean", "Malay", "Norwegian", "Persian",
  "Polish", "Portuguese", "Romanian", "Russian", "Spanish", "Swahili",
  "Swedish", "Tamil", "Thai", "Turkish", "Ukrainian", "Urdu",
  "Vietnamese",
]

const PROFICIENCY_OPTIONS = PROFICIENCIES.map((p) => ({ label: p, value: p }))

interface LanguageSkillRowProps {
  language: string;
  proficiency: Proficiency | "";
  index: number;
  onLanguageChange: (value: string) => void;
  onProficiencyChange: (value: Proficiency) => void;
  onRemove: () => void;
}

/**
 * One row in the language skills list.
 * Contains a searchable language combobox and a proficiency pill selector.
 */
export default function LanguageSkillRow({
  language,
  proficiency,
  index,
  onLanguageChange,
  onProficiencyChange,
  onRemove,
}: LanguageSkillRowProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-lg border border-border bg-accentLight/40 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-mist">
          Language {index + 1}
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove language ${index + 1}`}
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-border hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Language combobox */}
      <div className="mb-3">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={open}
              className={cn(
                "flex h-10 w-full items-center justify-between rounded-md border border-input bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 hover:bg-accentLight focus-visible:ring-royal focus-visible:ring-offset-2",
                !language && "text-muted-foreground"
              )}
            >
              {language || "Select a language…"}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
            <Command>
              <CommandInput placeholder="Search languages…" />
              <CommandList>
                <CommandEmpty>No language found.</CommandEmpty>
                <CommandGroup>
                  {COMMON_LANGUAGES.map((lang) => (
                    <CommandItem
                      key={lang}
                      value={lang}
                      onSelect={(val) => {
                        onLanguageChange(val)
                        setOpen(false)
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          language === lang ? "opacity-100 text-royal" : "opacity-0"
                        )}
                      />
                      {lang}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* Proficiency pill selector */}
      <PillSelector
        options={PROFICIENCY_OPTIONS}
        value={proficiency ? [proficiency] : []}
        onChange={(vals) => {
          if (vals[0]) onProficiencyChange(vals[0] as Proficiency)
        }}
      />
    </div>
  )
}
