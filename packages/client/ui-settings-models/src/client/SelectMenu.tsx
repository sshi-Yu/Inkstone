/**
 * Anchored dropdown selector built on `ui-primitives` `Menu`, replacing native
 * select elements so every picker shares theme surfaces, motion, keyboard
 * navigation, and optional live filtering.
 */

import { useCallback, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { IconChevronDownOutlineRegular, Menu } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives/client'
import styles from './ModelsSection.module.css'

/** One selectable entry in {@link SelectMenu}. */
export interface SelectMenuOption {
  /** Stored value reported through `onChange`. */
  readonly value: string
  /** Visible option text. */
  readonly label: string
  /** Disable selection for this option. */
  readonly disabled?: boolean
}

/** Optional footer action pinned below the scrolling option list. */
export interface SelectMenuAction {
  /** Unique menu item id. */
  readonly id: string
  /** Visible action label, given the current trimmed search query. */
  readonly label: (query: string) => string
  /** Optional leading icon. */
  readonly icon?: ReactNode
  /** Invoked when the footer action is chosen, receiving the trimmed search query. */
  readonly onSelect: (query: string) => void
}

/** Props of {@link SelectMenu}. */
export interface SelectMenuProps {
  /** Current selected value. */
  readonly value: string
  /** Available choices in display order. */
  readonly options: readonly SelectMenuOption[]
  /** Fallback text shown when `value` matches no option. */
  readonly placeholder?: string
  /** Report the selected and previous values together for keyed rows. */
  readonly onChange: (value: string, previous: string) => void
  /** Disable opening the dropdown. */
  readonly disabled?: boolean
  /** Accessible name of the trigger. */
  readonly 'aria-label'?: string | undefined
  /** Id of an external element labelling the trigger. */
  readonly 'aria-labelledby'?: string | undefined
  /** Id of an external description or validation message. */
  readonly 'aria-describedby'?: string | undefined
  /** Mark the trigger as invalid. */
  readonly 'aria-invalid'?: boolean | undefined
  /** Optional search configuration for long option lists. */
  readonly search?: {
    readonly label: string
    readonly clearLabel: string
    readonly emptyMessage: string
  }
  /** Optional pinned footer action rendered under a separator. */
  readonly footerAction?: SelectMenuAction
  /** Maximum rows visible before scrolling. */
  readonly maxVisibleRows?: number
  /** Extra class applied to the trigger wrapper. */
  readonly className?: string | undefined
  /** Extra class applied to the trigger button. */
  readonly triggerClassName?: string | undefined
}

/**
 * Render an accessible combobox trigger paired with a portaled `Menu`.
 * @param props - current value, options, optional search/footer, and change callback.
 * @returns the styled selector control.
 */
export function SelectMenu(props: SelectMenuProps): ReactNode {
  const {
    value, options, placeholder, onChange, disabled = false,
    search, footerAction, maxVisibleRows = 9, className, triggerClassName,
  } = props
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)

  const selected = options.find(option => option.value === value)
  const trimmedQuery = query.trim()

  const filtered = useMemo(() => {
    if (search === undefined || trimmedQuery.length === 0) return options
    const needle = trimmedQuery.toLowerCase()
    return options.filter(option =>
      option.label.toLowerCase().includes(needle)
      || option.value.toLowerCase().includes(needle))
  }, [options, search, trimmedQuery])

  const items = useMemo<readonly MenuEntry[]>(() =>
    filtered.map(option => ({
      id: option.value,
      label: option.label,
      ...option.disabled === true ? { disabled: true } : {},
    })), [filtered])

  const footer = useMemo<readonly MenuEntry[] | undefined>(() => {
    if (footerAction === undefined) return undefined
    return [{
      id: footerAction.id,
      label: footerAction.label(trimmedQuery),
      ...footerAction.icon === undefined ? {} : { icon: footerAction.icon },
    }]
  }, [footerAction, trimmedQuery])

  const close = useCallback((): void => {
    setOpen(false)
    setQuery('')
  }, [])

  const handleSelect = useCallback((id: string): void => {
    if (footerAction !== undefined && id === footerAction.id) {
      const submitted = trimmedQuery
      close()
      footerAction.onSelect(submitted)
      return
    }
    onChange(id, value)
    close()
  }, [close, footerAction, onChange, trimmedQuery, value])

  const triggerClasses = [styles['selectTrigger'], triggerClassName].filter(Boolean).join(' ')
  const wrapperClasses = [styles['selectRoot'], className].filter(Boolean).join(' ')

  return (
    <Menu
      open={open && !disabled}
      onClose={close}
      onSelect={handleSelect}
      selectedId={value}
      selection="check"
      items={items}
      {...footer === undefined ? {} : { footer }}
      dense
      portal
      minWidthFromAnchor
      maxVisibleRows={maxVisibleRows}
      anchorRef={triggerRef}
      className={wrapperClasses}
      listClassName={styles['selectMenuList']}
      search={search === undefined ? undefined : {
        label: search.label,
        clearLabel: search.clearLabel,
        value: query,
        onChange: setQuery,
        emptyMessage: search.emptyMessage,
      }}
      anchor={(
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-haspopup="menu"
          aria-expanded={open && !disabled}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={props['aria-describedby']}
          aria-invalid={props['aria-invalid']}
          disabled={disabled}
          data-open={open && !disabled ? '' : undefined}
          data-placeholder={selected === undefined ? '' : undefined}
          className={triggerClasses}
          onClick={() => {
            if (disabled) return
            if (open) close()
            else setOpen(true)
          }}
        >
          <span className={styles['selectTriggerLabel']}>
            {selected?.label ?? placeholder ?? value}
          </span>
          <IconChevronDownOutlineRegular size={13} className={styles['selectChevron']} />
        </button>
      )}
    />
  )
}
