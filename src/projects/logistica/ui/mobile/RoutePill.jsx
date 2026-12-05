import { X } from "lucide-react";
import { currentStep, iconFor, meters, stepText } from "../hangar/NavCard.jsx";

// Etiqueta da rota no celular: enquanto você anda, só a próxima instrução e quanto falta,
// para a cena ficar livre. Tocar abre o card da rota; o ✕ para.
export default function RoutePill({ destination, steps, walked, onOpen, onStop }) {
  const now = currentStep(steps, walked);
  const step = steps[now.index] || { type: "arrive", distance: 0 };
  const Icon = iconFor(step);
  const left = Math.max(0, destination.length - walked);
  return (
    <div className="log-route-pill" role="status">
      <button className="log-route-pill-main" onClick={onOpen} aria-label="Abrir a rota">
        <span className="log-route-pill-icon">
          <Icon size={20} />
        </span>
        <span>
          <b>{stepText({ ...step, distance: now.left }, destination.id)}</b>
          <small>Faltam {meters(left)} até {destination.id}</small>
        </span>
      </button>
      <button className="log-close" onClick={onStop} aria-label="Parar a rota">
        <X size={16} />
      </button>
    </div>
  );
}
