import serverless from "serverless-http";
import { createApp } from "../../server/app.js";

// Todas las rutas /api/* se redirigen aquí (ver netlify.toml)
export const handler = serverless(createApp(), { basePath: "/.netlify/functions/api" });
