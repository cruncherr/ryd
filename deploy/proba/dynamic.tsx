import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'

export default function dynamic<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, { loading }: { loading?: () => ReactNode } = {}) {
  const Part = lazy(load) as unknown as ComponentType<P>
  return function Dynamic(props: P) {
    return (
      <Suspense fallback={loading?.() ?? null}>
        <Part {...props} />
      </Suspense>
    )
  }
}
