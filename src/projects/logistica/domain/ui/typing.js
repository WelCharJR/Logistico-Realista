// A pessoa está digitando neste elemento? (campo de texto, área, lista ou conteúdo editável;
// controle deslizante, caixa de marcar e botão não contam). Atalhos e mudanças remotas esperam.
export const isTypingTarget = (el) =>
  !!el && typeof el.tagName === "string" && (el.isContentEditable === true || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(el.type)));
