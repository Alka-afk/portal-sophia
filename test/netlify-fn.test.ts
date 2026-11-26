import { handler } from "../netlify/functions/api.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real
const ev = (path: string, method = "GET", body?: any) => ({ httpMethod: method, path: "/.netlify/functions/api" + path, headers: { "content-type": "application/json" }, queryStringParameters: {}, body: body ? JSON.stringify(body) : null, isBase64Encoded: false });
const r1: any = await handler(ev("/api/health") as any, {} as any);
console.log("health:", r1.statusCode, r1.body);
const r2: any = await handler(ev("/api/gemini/chat", "POST", { messages: [{ role: "user", content: "hola" }] }) as any, {} as any);
console.log("chat sin keys:", r2.statusCode, JSON.parse(r2.body).details);
process.exit(0);
