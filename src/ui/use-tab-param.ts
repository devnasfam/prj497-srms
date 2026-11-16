import { useSearchParams } from 'react-router-dom';

/**
 * Keeps the selected tab in the URL (?tab=...), so a tab is a link.
 * The first id is the default and is kept out of the URL.
 */
export function useTabParam<Id extends string>(ids: readonly Id[], param = 'tab'): [Id, (id: Id) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get(param);
  const value = ids.find((id) => id === raw) ?? ids[0];
  const setValue = (id: Id) => {
    const next = new URLSearchParams(params);
    if (id === ids[0]) next.delete(param);
    else next.set(param, id);
    setParams(next, { replace: true });
  };
  return [value, setValue];
}
