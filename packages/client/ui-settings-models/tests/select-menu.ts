/** Test helpers for driving the Menu-backed {@link SelectMenu} combobox. */
import { fireEvent, screen, within } from '@testing-library/react'

/** Return the currently displayed label on a SelectMenu trigger. */
export function selectLabel(trigger: HTMLElement): string {
  return trigger.textContent?.trim() ?? ''
}

/** Open a SelectMenu trigger and return its portaled menu container. */
export function openSelectMenu(trigger: HTMLElement): HTMLElement {
  if (trigger.getAttribute('aria-expanded') !== 'true') fireEvent.click(trigger)
  return screen.getByRole('menu')
}

/** Return the visible option labels of a SelectMenu trigger, restoring closed state. */
export function selectMenuOptions(trigger: HTMLElement): string[] {
  const menu = openSelectMenu(trigger)
  const labels = within(menu).getAllByRole('menuitem').map(item => item.textContent?.trim() ?? '')
  fireEvent.keyDown(menu, { key: 'Escape' })
  return labels
}

/** Select an option by visible label from a SelectMenu trigger. */
export function pickSelectOption(trigger: HTMLElement, label: string): void {
  const menu = openSelectMenu(trigger)
  fireEvent.click(within(menu).getByRole('menuitem', { name: label }))
}
