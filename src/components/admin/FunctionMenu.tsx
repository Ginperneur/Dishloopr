import type { KeyboardEvent } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { searchFunctions, normalizeTerm, type FunctionEntry } from './functionSearch'

export interface MenuState {
  query: string
  active: number
}
export const emptyMenu: MenuState = { query: '', active: 0 }

interface Props {
  entries: readonly FunctionEntry[]
  groups: readonly string[]
  state: MenuState
  setState: (next: MenuState) => void
  onOpen: (id: string) => void
}

// Controlled component inside the existing shadcn Dialog. Radix handles Escape,
// tab trapping, accessible title and outside clicks. Only one instance at a time.
export function FunctionMenu({ entries, groups, state, setState, onOpen }: Props) {
  const { query, active } = state
  const searching = normalizeTerm(query) !== ''
  const matches = searching ? searchFunctions(entries, query) : []
  const at = Math.min(active, Math.max(0, matches.length - 1))
  const selected = matches[at]
  const setQuery = (query: string) => setState({ query, active: 0 })
  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey || !searching) return
    if (e.key === 'Enter') {
      e.preventDefault()
      if (selected && !e.repeat) onOpen(selected.id)
      return
    }
    const delta = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!delta || !matches.length) return
    e.preventDefault()
    const next = (at + delta + matches.length) % matches.length
    setState({ query, active: next })
    e.currentTarget.ownerDocument
      .getElementById('functie-' + matches[next].id)
      ?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <>
      <div className="fnSearch">
        <Search size={18} aria-hidden="true" />
        <input
          id="functie-zoeken"
          aria-label="Zoek een functie"
          placeholder="Zoek een functie…"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={searching}
          aria-controls={searching ? 'functie-resultaten' : undefined}
          aria-activedescendant={selected ? 'functie-' + selected.id : undefined}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          onKeyDown={handleKey}
        />
        {query && (
          <button
            type="button"
            className="icon"
            aria-label="Zoekopdracht wissen"
            onClick={(e) => {
              setQuery('')
              e.currentTarget.ownerDocument.getElementById('functie-zoeken')?.focus()
            }}
          >
            <X size={17} />
          </button>
        )}
      </div>
      {!searching ? (
        <div className="fnScroll" key="alles">
          <div className="directory">
            {groups.map((g) => {
              const section = entries.filter((a) => a.g === g)
              return section.length > 0 ? (
                <div key={g}>
                  <h3>{g}</h3>
                  {section.map((a) => (
                    <button type="button" data-function-id={a.id} key={a.id} onClick={() => onOpen(a.id)}>
                      {a.name}
                    </button>
                  ))}
                </div>
              ) : null
            })}
          </div>
        </div>
      ) : (
        <>
          <div role="status" aria-live="polite" className="fnCount">
            {matches.length === 0
              ? 'Geen functie gevonden'
              : matches.length === 1
              ? '1 functie gevonden'
              : matches.length + ' functies gevonden'}
          </div>
          <div
            id="functie-resultaten"
            role="listbox"
            aria-label="Gevonden functies"
            className="fnScroll fnResults"
            key={query}
          >
            {matches.map((entry, i) => (
              <button
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={at === i}
                id={'functie-' + entry.id}
                data-function-id={entry.id}
                key={entry.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onOpen(entry.id)}
              >
                <span>
                  <b>{entry.name}</b>
                  <small>{entry.g}</small>
                </span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            ))}
          </div>
          {!matches.length && (
            <div className="fnEmpty">
              <span>Probeer een andere naam of zoek op een onderdeel.</span>
              <button
                type="button"
                className="link"
                onClick={(e) => {
                  setQuery('')
                  e.currentTarget.ownerDocument.getElementById('functie-zoeken')?.focus()
                }}
              >
                Alle functies tonen
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}
