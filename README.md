# Alcance SOS

Maqueta 3D interactiva de un localizador portátil para una exposición universitaria. La carcasa, los módulos y el cableado están modelados en Three.js. El visor funciona sin Blender. La electrónica es una representación didáctica. La posición proviene del navegador o de un punto de prueba en Lima, y el envío real se hace por internet.

## Abrir la maqueta en Windows

Con Node.js 22.9 o superior, desde esta carpeta:

```powershell
npm.cmd ci
npm.cmd run dev
```

Abre la dirección local que indique la terminal y mantenla abierta durante la exposición. Las dependencias solo se descargan al instalar. El ensayo funciona sin internet una vez instalado. Abrir el mapa o comunicarse con Telegram sí requiere conexión.

## Presentar en clase

1. En **Prototipo**, gira el dispositivo arrastrándolo. Pulsa el botón naranja de la maqueta o **Probar botón SOS**. También puedes usar Tab y Enter. En simulación, el resultado incluye un enlace a un punto de prueba en el centro de Lima.
2. Pulsa **→** para abrir **Despiece**. Selecciona una de las diez piezas para iluminarla y leer su función.
3. Pulsa **→** para llegar a **Señal**. Reproduce el recorrido completo o elige un paso. **←** vuelve a la vista anterior.
4. En **Configuración**, puedes cambiar el punto de prueba por la ubicación del equipo. El navegador pide permiso al activar el SOS. En el celular, la ubicación requiere HTTPS o localhost.

## Conectar un celular a Telegram

1. En Telegram, abre el bot oficial [@BotFather](https://t.me/BotFather), envía `/newbot` y sigue sus indicaciones. Guarda el token en el archivo privado indicado abajo.
2. El destinatario debe abrir el chat privado del nuevo bot, pulsar **Iniciar** y escribir un mensaje reciente.
3. Copia `.dev.vars.example` a `.dev.vars` dentro de esta carpeta. Completa `TELEGRAM_BOT_TOKEN` y guarda. Desde la terminal ejecuta `npm.cmd run telegram:chats`. Mostrará los chats privados recientes del bot para que puedas identificar el del destinatario.
4. En el mismo archivo, completa `TELEGRAM_CHAT_ID` con el identificador elegido y `PRESENTER_KEY` con una clave larga y exclusiva para la exposición. Git ignora este archivo.
5. Reinicia el servidor. En **Configuración**, elige **Telegram del cuidador**, introduce la clave del presentador y pulsa **Aplicar**. Haz la primera prueba con el punto de Lima y revisa el chat del destinatario.

La aplicación inicia siempre en simulación. El destinatario se configura en el servidor. Una respuesta aceptada por Telegram confirma que el servicio recibió la solicitud. La recepción en el celular se comprueba en el chat.

## Comprobaciones y publicación

- `npm.cmd test` comprueba la autorización, los datos del mapa y las respuestas de Telegram usando un servicio simulado.
- `npm.cmd run build` prepara el sitio en `dist/` con la librería 3D local.
- Para la publicación acordada en Cloudflare Pages, el directorio raíz es el del repositorio, el comando de compilación es `npm run build` y la salida es `dist`. La función de Pages reside en `functions/api/alert.js`. Configura las tres variables como secretos en el entorno de producción antes de desplegar.
