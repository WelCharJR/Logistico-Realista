// Duplo toque com o dedo (ou caneta). O iOS nem sempre transforma dois toques em "dblclick",
// então a cena conta sozinha. Mouse nunca conta aqui: para ele o navegador já manda o dblclick.
export function createDoubleTap({ ms = 320, px = 24 } = {}) {
  let last = null;
  return (e) => {
    if (e.pointerType === "mouse") return false;
    const twice = last !== null && e.timeStamp - last.t < ms && Math.hypot(e.clientX - last.x, e.clientY - last.y) < px;
    last = twice ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY };
    return twice;
  };
}
