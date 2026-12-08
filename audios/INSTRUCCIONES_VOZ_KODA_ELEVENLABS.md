# 🐻 Guía para Integrar la Voz Real de Koda (Tierra de Osos) con ElevenLabs

Esta guía te explica cómo clonar la voz de **Koda (Tierra de Osos)** usando **ElevenLabs** y colocar los archivos de audio en Balú Calma.

---

## 1. Conseguir muestras de voz de Koda (Español Latino)

1. Ve a YouTube y busca clips de **Koda Tierra de Osos latino**.
2. Descarga o graba unos **2 a 4 minutos** de fragmentos donde Koda hable solo y con claridad (sin mucha música de fondo).
3. Si los clips tienen música de fondo, puedes pasar el audio por la herramienta web gratuita **[vocalremover.org](https://vocalremover.org/)** para dejar únicamente la voz limpia de Koda.

---

## 2. Clonar la voz en ElevenLabs

1. Entra a **[elevenlabs.io](https://elevenlabs.io/)** e inicia sesión (puedes usar cuenta gratuita o con prueba).
2. En el menú izquierdo ve a **Voices** o **VoiceLab**.
3. Haz clic en **Add Voice** y selecciona **Instant Voice Cloning**.
4. Nombra la voz: `Koda Balu`.
5. Sube los archivos de audio de Koda y haz clic en **Add Voice**.
6. En la configuración de la voz (*Voice Settings*):
   * **Stability:** ~`0.40 - 0.50` (para que conserve la espontaneidad y expresividad juguetona de Koda).
   * **Clarity / Similarity:** ~`0.75 - 0.85`.
   * **Style Exaggeration:** ~`0.15`.

---

## 3. Generar y descargar los audios clave

Escribe cada una de las siguientes frases en el sintetizador de ElevenLabs con la voz clonada de Koda y descarga el archivo `.mp3`:

| Nombre del archivo que debes guardar | Frase exacta a escribir en ElevenLabs |
| :--- | :--- |
| **`koda_saludo.mp3`** | *"¡Hola! ¡Qué emoción que estés aquí! Soy Balú. Tu compañero de aventuras. ¡Vamos a jugar juntos!"* |
| **`koda_inflado.mp3`** | *"¡Oh no! Sentí que tu respiración va un poquito rápida y me inflé como un globo gigante. ¡Mira cómo me llené de aire! Vamos a respirar juntos despacito para desinflarme. Sigue el círculo conmigo..."* |
| **`koda_desinflado.mp3`** | *"¡Yupi! ¡Me desinflaste por completo! Tu respiración y tu cuerpo ahora están tranquilos y en paz. ¡Eres el mejor compañero!"* |
| **`koda_tranquilo.mp3`** | *"¡Qué bien! Tu respiración se siente tranquila y en paz. ¡Hiciste un trabajo fantástico!"* |
| **`koda_chat_info.mp3`** | *"¡Aquí puedes platicarle a tus papás todo lo que sientes sin salir de Balú! Ellos te responderán aquí mismo."* |

---

## 4. Colocar los archivos en la carpeta `audios/`

Copia los archivos descargados dentro de esta misma carpeta:
`c:\Users\HP\Desktop\telemedicina\audios\`

**¡Y listo!** La aplicación Balú Calma ya está programada para:
1. Detectar automáticamente si los archivos MP3 de Koda existen y reproducirlos con su voz real y sincronizar la boquita del oso.
2. Si algún archivo aún no está o se dice un nombre nuevo, el sistema usa de respaldo el sintetizador calibrado especialmente al tono agudo y alegre de Koda (`pitch: 1.48`, `rate: 1.02`).
