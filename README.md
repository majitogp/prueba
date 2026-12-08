# 🧸 Balú Calma - Plataforma de Telemedicina Pediátrica & Biomarcadores Vocales

Sistema interactivo para la **detección y regulación de estados de ansiedad en niños de 5 a 12 años**, combinando biomarcadores acústicos de frecuencia respiratoria (RPM), método Grounding (5-4-3-2-1), biofeedback visual del osito globo ("Balú") y control de acceso clínico por roles con Clave Única.

---

## 🚀 ¿Cómo Iniciar la Aplicación en tu Computadora?

Haz doble clic sobre el archivo:
👉 [**`iniciar_app.bat`**](file:///c:/Users/HP/Desktop/telemedicina/iniciar_app.bat)

Esto abrirá la consola y tu navegador predeterminado en `http://localhost:5000` con el servidor local activo:

- **💻 Para usar en esta computadora:** `http://localhost:5000/`
- **📱 Para abrir en tu celular (en el mismo Wi-Fi):** La consola negra te indicará tu enlace Wi-Fi (ejemplo: `http://192.168.1.XX:5000/`).

---

## 🌟 Módulos y Funcionalidades del Sistema

### 1. 🧸 Control de Acceso Infantil (Entorno Exclusivo del Niño)
- **Registro Pediátrico Completo:** Nombre, fecha de cumpleaños (calcula la edad automáticamente), teléfono de papá/mamá, contraseña secreta y consentimiento parental.
- **Inicio de sesión infantil:** Los niños ya registrados solo ingresan su Nombre y Contraseña.
- **Entorno lúdico sin estrés:** El niño solo interactúa con Balú. **No ve gráficas médicas, números de RPM ni diagnósticos** para evitar ansiedad de rendimiento.
- **Biomarcadores en silencio:** Cuando el niño habla con Balú, el audio se procesa en segundo plano y se almacena en su expediente médico.
- **Clave Única del Paciente:** El niño cuenta con el botón **"🔑 Mi Clave"** en su pantalla con su código de 4 dígitos (ej: `BALU-8421`) para vincularse con su médico fácilmente, sin necesidad de cámaras ni códigos QR.
- **Micrófono Compatible con Teléfonos Celulares:** Al presionar **"Cuéntame"** desde un celular, el teléfono abre de inmediato la grabadora de voz nativa del dispositivo, permitiendo hablar con Balú en cualquier smartphone sin bloqueos de seguridad.

### 2. 🩺 Control de Acceso Médico (Portal de Monitoreo Clínico)
- **Pestaña "Soy Médico":** Permite al especialista iniciar sesión con su cuenta o registrar una nueva (Nombre, Cédula profesional, Hospital, Usuario y Contraseña).
- **Concatenación Directa por Clave:**
  - El médico pulsa **"➕ Concatenar"**, escribe la clave del niño (ej: `BALU-8421`) y pulsa **Vincular**.
  - Si el niño se registró en otro equipo o celular, puede escribir su nombre y edad para agregarlo de inmediato.
  - El sistema busca automáticamente en la memoria del servidor local `datos_clinicos.json`.
- **Expediente Clínico Digital:**
  - Directorio de pacientes asignados con alertas visuales (Normal vs Taquipnea).
  - Selector de sesiones históricas por fecha y hora.
  - Gráfica de la **Envolvente Respiratoria RMS (Filtro Butterworth 0.4 Hz de fase cero)** con los picos de respiración marcados en rojo.
  - Gráfica de Forma de Onda acústica (Waveform).
  - Cálculo de **RPM**, **frecuencia en Hz** y clasificación clínica.
  - Espacio para redactar y guardar **Notas Clínicas y Diagnóstico**.

### 3. 📱 Aplicación Móvil (Formato APK y PWA)
- **Instalación directa en celular (PWA):** Abre el enlace en Chrome o Safari y selecciona *"Agregar a pantalla principal"* o *"Instalar app"*. Se instala con su propio ícono y corre a pantalla completa.
- **Generación de archivo APK en 2 minutos:** En [pwabuilder.com](https://www.pwabuilder.com), ingresa el enlace de la app y pulsa *"Download APK"*.
- **Proyecto Nativo Android Studio:** En la carpeta [`android_project/`](file:///c:/Users/HP/Desktop/telemedicina/android_project) tienes el proyecto nativo listo con permisos de micrófono configurados en `AndroidManifest.xml` para compilar con un clic.

### 4. 🐍 Backend en Python (Opcional para Tesis o Servidores en la Nube)
En la carpeta [`backend/`](file:///c:/Users/HP/Desktop/telemedicina/backend):
- `analyzer.py`: Código original de Librosa y SciPy estructurado en funciones limpias.
- `server.py`: API REST con FastAPI (`/api/analyze-audio`) para procesamiento de audio en servidor.
- `requirements.txt`: Dependencias de Python (`librosa`, `scipy`, `fastapi`, `uvicorn`, etc.).

---

## 💾 ¿Cómo se Guarda la Información para que NUNCA se Pierda?

El sistema cuenta con un **triple mecanismo de seguridad y persistencia**:

1. **Almacenamiento Local Protegido (Navegador):**
   - El sistema solicita al navegador blindar el almacenamiento como `PERSISTENTE` (`navigator.storage.persist()`), evitando que Chrome o Edge lo eliminen automáticamente.
   - Mientras uses tu navegador habitual (ej. Google Chrome), tus sesiones, pacientes y notas permanecerán guardados aunque apagues la computadora.

2. **Sincronización Automática en Disco Duro (`datos_clinicos.json`):**
   - Cada vez que inicias la app con [**`iniciar_app.bat`**](file:///c:/Users/HP/Desktop/telemedicina/iniciar_app.bat), cualquier cambio (registro de médico, niño vinculado, respiraciones medidas o notas clínicas) se guarda automáticamente en un archivo físico real en tu carpeta:
     👉 `c:\Users\HP\Desktop\telemedicina\datos_clinicos.json`
   - Si borras el historial del navegador o cambias de explorador, la plataforma recupera los datos de ese archivo en disco al arrancar.

3. **Copia de Seguridad Manual (1 Clic):**
   - En el panel del médico encontrarás dos botones:
     - **💾 Respaldar (.json):** Descarga un archivo `Respaldo_Balu_Calma_YYYY-MM-DD.json`. Puedes guardarlo en una memoria USB o Google Drive.
     - **📂 Restaurar:** Si cambias de computadora o reinstalas Windows, seleccionas tu archivo de respaldo y recuperas el 100% de los pacientes, expedientes y gráficas en 1 segundo.

---

## 📁 Archivos Disponibles en esta Carpeta

| Archivo / Carpeta | Descripción |
| :--- | :--- |
| **`iniciar_app.bat`** | Lanzador de un clic para iniciar el servidor local en Windows. |
| **`index.html`** | Estructura visual de la app (Acceso infantil, acceso médico y expedientes). |
| **`app.js`** | Lógica de voz infantil, DSP de respiración, soporte de micrófono móvil y base de datos local. |
| **`styles.css`** | Estilos, animaciones del osito Balú y pacer de respiración. |
| **`balu_todo_en_uno.html`** | Versión portátil de un solo archivo (ideal para enviar por correo/WhatsApp). |
| **`Balu_Calma_Para_Enviar.zip`** | Paquete comprimido listo para compartir con otras personas. |
| **`datos_clinicos.json`** | Base de datos física persistente en disco duro. |
| **`manifest.json` y `sw.js`** | Archivos de configuración para instalar como app en celulares. |
| **`android_project/`** | Proyecto nativo para compilar el archivo **`.apk`** en Android Studio. |
| **`backend/`** | Microservicio en Python con FastAPI y Librosa/SciPy. |
