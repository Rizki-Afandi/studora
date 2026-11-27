'use client'

import React, { useState, useEffect } from 'react'
import { WifiOff } from 'lucide-react'

export function OfflineBar() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (isOnline) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[var(--bahaya)] text-white text-xs py-1.5 px-4 flex items-center justify-center gap-2 font-medium z-50 sticky top-0 shrink-0 shadow-xs"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Anda sedang offline. Fitur sinkronisasi dan tindakan tulis dinonaktifkan sementara.</span>
    </div>
  )
}
