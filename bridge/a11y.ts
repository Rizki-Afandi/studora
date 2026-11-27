/**
 * Utilitas Aksesibilitas DOM (§11)
 * Menggunakan dom-accessibility-api untuk menghitung nama aksesibel, role, dan deskripsi.
 */

import { computeAccessibleName, computeAccessibleDescription, getRole } from 'dom-accessibility-api'

export interface AccessibleElementMeta {
  role: string
  name: string
  description?: string
  isInteractive: boolean
  isDisabled: boolean
  value?: string
}

export function getElementA11yMeta(element: Element): AccessibleElementMeta {
  let role = ''
  try {
    role = getRole(element) || element.tagName.toLowerCase()
  } catch {
    role = element.tagName.toLowerCase()
  }

  let name = ''
  try {
    name = computeAccessibleName(element)
  } catch {
    name = element.getAttribute('aria-label') || element.getAttribute('title') || ''
  }

  let description: string | undefined
  try {
    const desc = computeAccessibleDescription(element)
    if (desc) description = desc
  } catch {
    // Abaikan jika tidak tersedia
  }

  const tagName = element.tagName.toLowerCase()
  const isButton = tagName === 'button' || role === 'button'
  const isLink = (tagName === 'a' && element.hasAttribute('href')) || role === 'link'
  const isInput = tagName === 'input' || tagName === 'textarea' || tagName === 'select' || role === 'textbox'
  const isControl = isButton || isLink || isInput || ['checkbox', 'radio', 'tab', 'switch', 'menuitem'].includes(role)

  const isDisabled =
    element.hasAttribute('disabled') ||
    element.getAttribute('aria-disabled') === 'true' ||
    ('disabled' in element && element.disabled === true)

  let value: string | undefined
  if (typeof HTMLInputElement !== 'undefined' && element instanceof HTMLInputElement) {
    if (element.type === 'password') {
      value = '[PASSWORD]'
    } else {
      value = element.value
    }
  } else if (
    (typeof HTMLTextAreaElement !== 'undefined' && element instanceof HTMLTextAreaElement) ||
    (typeof HTMLSelectElement !== 'undefined' && element instanceof HTMLSelectElement)
  ) {
    value = element.value
  } else if ('value' in element && typeof element.value === 'string') {
    const isPwd = ('type' in element && element.type === 'password') || element.getAttribute('type') === 'password'
    value = isPwd ? '[PASSWORD]' : element.value
  }

  return {
    role,
    name: name.trim(),
    description: description?.trim(),
    isInteractive: isControl && !isDisabled,
    isDisabled,
    value,
  }
}

