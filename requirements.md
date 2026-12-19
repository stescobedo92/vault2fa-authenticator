# Requisitos del Producto — Vault2FA Authenticator

## Objetivo General
Construir una aplicación móvil autenticadora 2FA inspirada en Microsoft Authenticator que genere códigos estándar compatibles con cualquier aplicación o servicio que soporte autenticación de dos factores (2FA), junto con herramientas interactivas y documentación clara para integrar la validación 2FA en las demás aplicaciones del usuario.

## Funcionalidades Confirmadas

1. **Generación de códigos TOTP y HOTP en tiempo real**
   - Cumplimiento estricto de **TOTP (RFC 6238)** y **HOTP (RFC 4226)**.
   - Soporte para **6 u 8 dígitos**.
   - Soporte para algoritmos **SHA-1**, **SHA-256** y **SHA-512**.
   - Temporizador circular visual de 30 segundos (o período personalizado) con cambio de color en los últimos segundos; avance manual de contador para HOTP.

2. **Lista principal de cuentas estilo Microsoft Authenticator**
   - Barra de búsqueda instantánea por emisor o nombre de cuenta y filtros rápidos.
   - Insignias visuales distintivas por servicio/emisor.
   - Copia rápida del código al portapapeles con un toque, feedback háptico y aviso visual.
   - Cuentas de ejemplo iniciales claramente etiquetadas para explorar la app de inmediato.

3. **Alta de cuentas por QR y registro manual**
   - Escáner de códigos QR estándar `otpauth://totp/...` y `otpauth://hotp/...` usando la cámara del dispositivo (con soporte alternativo de pegado de URI `otpauth://` en web o sin cámara).
   - Formulario manual con clave secreta Base32, emisor, cuenta, tipo (TOTP/HOTP), dígitos (6/8), algoritmo (SHA-1/256/512), período o contador inicial y vista previa en vivo del código.

4. **Vista detallada de cuenta**
   - Código ampliado en fuente monoespaciada tabular con temporizador grande.
   - Indicador del **próximo código** para TOTP.
   - Edición de nombre de cuenta, emisor y fijado como favorita.
   - Visualización de código QR estándar `otpauth://` para migración y copia de secreto/URI.
   - Eliminación segura con confirmación explícita compatible con nativo y web.

5. **Seguridad y privacidad de la bóveda**
   - Bloqueo mediante **PIN** personalizable (4 o 6 dígitos) y soporte de **biometría** (Face ID / huella digital en dispositivos compatibles).
   - **Modo de privacidad** para ocultar códigos (`••• •••`) hasta que el usuario los toque.
   - Exportación e importación de cuentas mediante URIs `otpauth://` estándar.

6. **Validador 2FA interactivo integrado**
   - Generación de secretos de prueba Base32 con código QR `otpauth://` listo para escanear o añadir con un toque.
   - Simulador de verificación del lado del servidor (usando el backend real de la app) con ventana de tolerancia configurable (`±0`, `±1`, `±2` pasos) y visualización de los pasos de tiempo (`-1`, `0`, `+1`).

7. **Centro de integración para desarrolladores**
   - Guía paso a paso del flujo completo de integración 2FA (registro con QR, verificación inicial, códigos de respaldo, login y protección anti-replay).
   - Ejemplos de código listos para copiar en **Node.js (TypeScript)**, **Python**, **Go** y **PHP**.

## Restricciones de Plataforma
- Stack fijo Expo Router / React Native / TypeScript / NativeWind + Express/tRPC en puertos `8081` y `3000`.
- Iconografía de marca cuadrada sin esquinas redondeadas pre-horneadas y registrada en `app.config.ts`.
- En Expo Web, las funciones exclusivas de hardware (cámara nativa, biometría nativa, hápticos) cuentan con flujo alternativo limpio para no bloquear pruebas en navegador.
