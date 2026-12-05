import { useEffect, useRef } from "react";

// Nuvem sem login de editor: o hangar entra (e fica) no modo visualização; ao entrar como editor,
// sai dele — só se foi a nuvem que ligou (o modo que a pessoa ligou sozinha continua).
export function useForcedViewOnly(readOnly, viewOnly, toggle) {
  const forcedRef = useRef(false);
  useEffect(() => {
    if (readOnly && !viewOnly) {
      forcedRef.current = true;
      toggle();
    } else if (!readOnly && viewOnly && forcedRef.current) {
      forcedRef.current = false;
      toggle();
    }
  }, [readOnly]); // eslint-disable-line react-hooks/exhaustive-deps
}
