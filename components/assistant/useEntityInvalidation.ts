'use client'

import { useEffect } from 'react'

/**
 * Hook untuk mendengarkan perubahan entitas dari Asisten AI (§13.4).
 * Memungkinkan pembaruan komponen data tanpa reload halaman penuh.
 */
export function useEntityInvalidation(callback: (detail?: unknown) => void) {
  useEffect(() => {
    const handleEntityChanged = (event: Event) => {
      const customEvent = event as CustomEvent
      callback(customEvent.detail)
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('data-entity-changed', handleEntityChanged)
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('data-entity-changed', handleEntityChanged)
      }
    }
  }, [callback])
}

