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
2. Abre **Circuito** para ver el montaje de servicio sin carcasa ni tapa, con las piezas espaciadas para la inspección. Elige un conductor en la maqueta, la lista o el esquema para seguirlo entre dos terminales.
3. Pulsa **→** para abrir **Despiece**. Selecciona un conjunto en la escena o en la lista para aislarlo. Arrastra para ver el reverso y usa la rueda o los controles de zoom para acercarte. Pulsa **Esc** o **Volver al despiece** para recuperar la vista general.
4. Pulsa **→** para llegar a **Señal**. Reproduce el recorrido completo o elige un paso. **←** vuelve a la vista anterior.
5. En **Configuración**, puedes cambiar el punto de prueba por la ubicación del equipo. El navegador pide permiso al activar el SOS. En el celular, la ubicación requiere HTTPS o localhost.

## Qué se compraría para la maqueta física

Los once conjuntos del visor agrupan materiales. La interfaz auxiliar representa un divisor resistivo para RX del GSM y un MOSFET lógico con resistencia de descarga para el zumbador piezoeléctrico activo. El diseño propone un conjunto de carga y protección con salidas reguladas de 5 V y 4 V, GPS en placa compatible con alimentación de 5 V y UART de 3,3 V, pulsador con pull-up interno y masa común. El RX del GPS queda libre para lectura unidireccional. La rama del módem usa conductores de potencia soldados. Las conexiones y los terminales son una propuesta didáctica entre módulos y deben contrastarse con la variante real antes del montaje. Una posible compra para una unidad incluiría:

| Función | Materiales orientativos |
| --- | --- |
| Control y localización | Una placa ESP32 de desarrollo y un módulo GPS NEO-6M con antena. Las dos placas se adquieren ensambladas. |
| Comunicación | Un módulo SIM800L con antena y una micro-SIM activa de un operador con cobertura 2G en el lugar de la prueba. |
| Interacción | Un pulsador momentáneo y un zumbador adecuado para el circuito. |
| Alimentación | Una batería recargable y la electrónica de carga, protección y regulación que requieran las placas elegidas. Estas funciones pueden venir integradas o repartidas en varios módulos. |
| Montaje | Una placa perforada, varios cables y conectores, una caja con tapa y los tornillos o separadores para fijar las placas. |

El número de unidades y compras depende de qué incluya cada kit. Los modelos del visor son ilustrativos. Para construir una unidad habría que definir el esquema y comprobar la alimentación de cada módulo, en especial los picos de corriente del SIM800L.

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
