import React from "react";

/** Cielo decorativo: nubes que flotan (modo claro) y estrellas que titilan (modo oscuro). Solo anima transform/opacity. */
export const SkyDecor: React.FC = () => (
  <div className="sky-decor" aria-hidden="true">
    <div className="sky-stars" />
    <i className="sky-cloud c1" />
    <i className="sky-cloud c2" style={{ ["--s" as any]: 0.7 }} />
    <i className="sky-cloud c3" style={{ ["--s" as any]: 1.15 }} />
    <i className="sky-cloud c4" style={{ ["--s" as any]: 0.55 }} />
  </div>
);
