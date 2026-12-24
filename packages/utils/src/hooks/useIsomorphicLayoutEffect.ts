import { useEffect, useLayoutEffect } from "react"

/** useLayoutEffect on the client, useEffect during SSR so React does not warn. */
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

export default useIsomorphicLayoutEffect
