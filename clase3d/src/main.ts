/** Cinnabot Clases 3D: según la ventana, la clase (salón), el compañero flotante o el lector de documentos. */
import "./style.css";

const modo = new URLSearchParams(location.search).get("modo");
if (modo === "companero") import("./companero").then((m) => m.iniciarCompanero());
else if (modo === "lector") import("./lector").then((m) => m.iniciarLector());
else import("./clase").then((m) => m.iniciarClase());
