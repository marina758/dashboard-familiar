import { useCallback, useEffect, useState } from 'react'
import { loadData, saveData } from '../storage'
import type { AppData } from '../types'

export function useAppData() {
  const [data, setData] = useState<AppData>(() => loadData())

  useEffect(() => {
    saveData(data)
  }, [data])

  const update = useCallback((updater: (prev: AppData) => AppData) => {
    setData(updater)
  }, [])

  return { data, update }
}
