import { wantsToLook as w } from "../src/lib/voice";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real
const si=["Mira esto, ¿qué es?","¿Me explicas esta parte por favor?","explícame esto","¿Qué dice la tabla?","¿qué significa esto de aquí?","Fíjate en la figura","lo que está a la derecha","¿Qué es lo que está subrayado?","acá dice algo raro"];
const no=["sí, entiendo","¿y por qué pasa eso?","gracias, sigue","¿qué son las quimiocinas?","no entendí lo último","¿esto es importante para la prueba?","dame otro ejemplo"];
let bad=0; for(const t of si) if(!w(t)){bad++;console.log("✗ debería mirar:",t)} for(const t of no) if(w(t)){bad++;console.log("✗ no debería mirar:",t)}
if(bad) process.exit(1); console.log(`✔ modo voz: ${si.length+no.length} frases bien clasificadas (mira la pantalla solo cuando se lo piden)`);
