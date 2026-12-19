# Arquitectura y Diseño — Vault2FA Authenticator

## 1. Dirección de Diseño (Fluent Security Minimalism)

Dado que el proyecto es un clon profesional de Microsoft Authenticator con herramientas integradas de validación e integración 2FA para desarrolladores, se adopta la estética **Fluent Security Minimalism** inspirada en Fluent 2 y diseñada para claridad criptográfica en una sola mano.

- **Movimiento de Diseño**: *Fluent Security Minimalism* — minimalismo funcional de alta confianza inspirado en Microsoft Fluent 2, con superficies nítidas, separación por contraste sutil, tipografía tabular de precisión y retroalimentación táctil inmediata.
- **Principios Fundamentales**:
  1. **Legibilidad instantánea bajo presión**: los códigos OTP de 6 u 8 dígitos dominan la jerarquía visual en fuente monoespaciada tabular agrupada (`482 913`), legibles en menos de un segundo.
  2. **Confianza sin ruido visual**: superficies limpias con separación por bordes de 1px y elevaciones sutiles, evitando gradientes decorativos innecesarios en la lista de cuentas.
  3. **Ergonomía vertical a una mano**: búsqueda superior accesible, tarjetas con área táctil generosa para copiar con un toque y navegación inferior de 4 pestañas claras.
  4. **Transparencia criptográfica para desarrolladores**: el mismo lenguaje limpio sirve tanto para usar códigos en el día a día como para inspeccionar ventanas de tiempo, URIs `otpauth://` y código de integración.
- **Filosofía de Color**: El color comunica estado de seguridad y urgencia temporal. El azul Azure (`#0078D4`) transmite confianza empresarial e identidad del autenticador; los neutros fríos (`#F4F6F9` en claro y `#0B0F14` en oscuro) reducen la fatiga ocular; el verde esmeralda (`#107C10` / `#3FB950`) confirma verificaciones exitosas y copiado; el ámbar (`#D97706`) advierte cuando quedan ≤10 segundos; y el rojo coral (`#D83B01` / `#F87171`) señala la cuenta regresiva crítica (≤5 segundos) o acciones destructivas.
- **Paradigma de Layout**: Flujo vertical de lista de bóveda de alta densidad controlada (una tarjeta por cuenta con escudo/marca a la izquierda, datos + código al centro y anillo temporizador a la derecha), complementado con hojas modales/stack enfocadas para escanear QR, editar y visualizar códigos ampliados.
- **Elementos Distintivos**:
  1. **Anillo temporizador circular SVG** con transición cromática progresiva (`Azure → Ámbar → Coral`) y contador numérico central.
  2. **Insignias de servicio autodetectadas** que asignan color corporativo e inicial/icono por emisor (Microsoft, GitHub, Google, AWS, Stripe, Cloudflare, etc.).
  3. **Tarjeta de código tabular con vista previa del próximo código** para evitar expiraciones en los últimos segundos.
- **Filosofía de Interacción**: Tocar un código lo copia al instante con vibración háptica ligera y un aviso discreto ("Código copiado"); tocar la tarjeta abre el detalle completo con QR de migración y edición; las acciones destructivas exigen confirmación explícita compatible con nativo y web.
- **Animación**: Transiciones sobrias y rápidas (150–250ms, curva ease-out). El anillo temporizador se actualiza con fluidez cada segundo, la pantalla de PIN responde con retroalimentación háptica y sacudida breve ante PIN incorrecto, y el modo privacidad revela el código temporalmente durante 5 segundos al tocarlo.
- **Sistema Tipográfico**: Sans-serif nativa del sistema (`SF Pro` en iOS, `Roboto` en Android, `Segoe UI` / system-ui en Web) para títulos (`22–28px`, semibold/bold) y metadatos (`13–15px`), combinada con fuente monoespaciada con `fontVariant: ['tabular-nums']` (`26–40px`, bold, tracking abierto) para todos los códigos OTP y secretos Base32.
- **Esencia de Marca**: *Vault2FA Authenticator* es una bóveda móvil de códigos 2FA estándar (RFC 6238/4226) diseñada para usuarios y desarrolladores que necesitan seguridad nivel empresarial y pruebas de integración en un solo lugar. Personalidad: **Preciso, Confiable, Directo**.
- **Voz de Marca**: Clara, técnica cuando hace falta y libre de rellenos genéricos.
  - Ejemplo 1: *"Tu código rota cada 30 segundos. Toca para copiar al instante."*
  - Ejemplo 2: *"Verificado en el servidor — coincidencia exacta en ventana actual (Δ 0)."*
- **Logotipo e Identidad Visual**: Escudo geométrico blanco sobre azul Azure profundo (`#0078D4 → #004E8C`) con un motivo interno de cerradura y 6 puntos que simbolizan los 6 dígitos OTP.
- **Color de Marca Distintivo**: **Azure Vault Blue (`#0078D4`)**.

## 2. Arquitectura Técnica

### Stack Fijo (Expo Mobile Starter)
- **Cliente Móvil y Web Preview**: Expo SDK 58, React Native 0.88, Expo Router, TypeScript, NativeWind v4, `react-native-svg`, `expo-camera`, `expo-local-authentication`, `expo-clipboard`, `expo-haptics`, `expo-secure-store`, `@react-native-async-storage/async-storage`.
- **Criptografía Estándar Compartida (`shared/otp.ts`)**:
  - Implementación síncrona y multiplataforma (iOS, Android, Web, Node/Vitest) usando `@noble/hashes` (`hmac`, `sha1`, `sha256`, `sha512`).
  - Codificación/decodificación Base32 (RFC 4648) tolerante a espacios, guiones y minúsculas.
  - Generación y verificación **HOTP (RFC 4226)** y **TOTP (RFC 6238)** con soporte para `SHA-1`, `SHA-256`, `SHA-512`, `6` u `8` dígitos, períodos configurables (30s por defecto) y ventana de tolerancia temporal (`±window`).
  - Parser y serializador completo de URIs estándar **`otpauth://totp/...`** y **`otpauth://hotp/...`**.
- **Generación de Códigos QR (`components/qr-matrix.tsx`)**:
  - Usa `qrcode.create()` (matriz pura JS sin dependencias de canvas nativo) renderizada con `react-native-svg` para funcionar sin fricción en iOS, Android y Web.
- **Almacenamiento Seguro (`lib/vault-storage.ts`)**:
  - En dispositivos nativos (iOS/Android): `expo-secure-store` para secretos y configuración de PIN/biometría (con fallback seguro si el payload excede límites por clave, particionando o usando almacenamiento local).
  - En Web Preview: `AsyncStorage` con prefijo aislado `@vault2fa/*`.
  - Estado global en `lib/vault-context.tsx` con reloj sincronizado cada 500ms para cuenta regresiva exacta sin deriva visual.
- **Servidor API (`server/routers.ts`, puerto 3000)**:
  - Router `totp` en tRPC (`totp.generateDemoSecret`, `totp.verify`) que ejecuta validación real del lado del servidor con tolerancia de ventana temporal para el simulador 2FA integrado.

## 3. Estructura de Archivos

```text
shared/
  otp.ts                    # Motor criptográfico RFC 6238/4226, Base32 y parser otpauth://
  otp.test.ts               # Pruebas unitarias con vectores oficiales RFC 4226 y RFC 6238
  service-catalog.ts        # Catálogo de iconos/colores por emisor y snippets de integración
lib/
  vault-storage.ts          # Persistencia segura de cuentas y configuración de bóveda
  vault-context.tsx         # Contexto global de cuentas, bloqueo PIN/biometría y privacidad
components/
  countdown-ring.tsx        # Temporizador circular SVG de 30s con cambio cromático
  service-badge.tsx         # Insignia corporativa por servicio
  qr-matrix.tsx             # Renderizador SVG de códigos QR otpauth://
  vault-lock-screen.tsx     # Pantalla de desbloqueo por PIN y biometría (Face ID / Huella)
  confirm-modal.tsx         # Modal de confirmación multiplataforma (nativo + web)
  account-card.tsx          # Tarjeta de cuenta estilo Microsoft Authenticator
app/
  _layout.tsx               # Root layout con VaultProvider y overlay de bloqueo
  add.tsx                   # Escáner QR con cámara + formulario manual de cuenta
  account/[id].tsx          # Vista detallada: código ampliado, próximo código, QR y edición
  (tabs)/
    _layout.tsx             # 4 pestañas: Autenticador, Validador, Integrar, Seguridad
    index.tsx               # Lista principal de cuentas con búsqueda y copia en un toque
    validator.tsx           # Validador 2FA interactivo (local + verificación real en servidor)
    integrate.tsx           # Centro de integración con guía y código Node.js/Python/Go/PHP
    settings.tsx            # PIN, biometría, modo privacidad e importación/exportación
server/
  routers.ts                # Router tRPC `totp` para pruebas de validación en servidor
```

## 4. Ejecución de Servicios
- **API**: `pnpm dev:server` en puerto `3000`.
- **Metro / Web Preview**: `pnpm dev:metro` en puerto `8081`.
