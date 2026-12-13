import { useEffect, type DependencyList } from 'react';
import { usePaintKey, useWidth } from '../lib/dom';

/** Imperatives D3-Diagramm in einem Container: neu zeichnen bei Datenänderung, Breite oder Farbschema */
export function useChart(draw: (box: HTMLDivElement, W: number) => void, deps: DependencyList) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const paint = usePaintKey();
  useEffect(() => {
    if (ref.current && W > 0) draw(ref.current, W);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, W, paint]);
  return ref;
}
