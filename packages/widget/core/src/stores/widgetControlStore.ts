import { create } from 'zustand'
import type { WidgetRoute } from '@layerswap/widget-types'

export const useWidgetControlStore = create<{ control?: WidgetRoute }>(() => ({}))
export const setWidgetControl = (control?: WidgetRoute) => useWidgetControlStore.setState({ control })
