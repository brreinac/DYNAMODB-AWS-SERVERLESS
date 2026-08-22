# Purchase Approval Serverless

Aplicación serverless para gestionar solicitudes de compra que requieren la aprobación de tres responsables.

El flujo completo permite:

- Crear solicitudes de compra.
- Definir exactamente tres aprobadores.
- Generar un enlace único para cada aprobador.
- Validar el acceso mediante OTP.
- Aprobar o rechazar una solicitud.
- Registrar el estado individual de cada aprobador.
- Completar automáticamente la solicitud después de las tres aprobaciones.
- Generar un PDF con las evidencias.
- Almacenar el PDF en Amazon S3.
- Descargar la evidencia desde el frontend.
- Ejecutar todo el flujo sobre AWS mediante una arquitectura serverless.

La aplicación está implementada utilizando TypeScript, Node.js, React, Webpack Module Federation, AWS Lambda, API Gateway, DynamoDB y Amazon S3.

---

# 1. Arquitectura

```text
                              FRONTEND
                                 │
                                 ▼
                  ┌──────────────────────────┐
                  │       React Shell        │
                  │                          │
                  │  Module Federation Host  │
                  └────────────┬─────────────┘
                               │
              ┌────────────────┼────────────────┐
              │                │                │
              ▼                ▼                ▼
       Purchase Request   Dashboard        Approval
          Microfrontend   Microfrontend   Microfrontend
              │                │                │
              └────────────────┼────────────────┘
                               │
                               │ HTTP / JSON
                               ▼
                     ┌─────────────────────┐
                     │    API Gateway      │
                     │       REST          │
                     └──────────┬──────────┘
                                │
                                ▼
                     ┌─────────────────────┐
                     │    AWS Lambda       │
                     │     Node.js 24      │
                     │       ARM64         │
                     └──────┬────────┬─────┘
                            │        │
                   ┌────────┘        └────────┐
                   ▼                          ▼
          ┌─────────────────┐        ┌─────────────────┐
          │    DynamoDB     │        │       S3        │
          │                 │        │                 │
          │ Requests        │        │ Evidence PDF    │
          │ Approvers       │        │                 │
          │ OTP hashes      │        │                 │
          └─────────────────┘        └─────────────────┘

El frontend está dividido en cuatro aplicaciones:

frontend/
├── shell/
├── purchase-request/
├── request-dashboard/
├── approval/
└── shared/

El shell actúa como host de Module Federation y consume los tres microfrontends.

2. Tecnologías
Backend
Node.js 24
TypeScript
AWS Lambda
AWS API Gateway
DynamoDB
Amazon S3
AWS SDK v3
PDFKit
Jest
ESLint
Frontend
React 18
TypeScript
React Router
Webpack 5
Module Federation
Jest
Testing Library
Infraestructura
AWS SAM
CloudFormation
Lambda ARM64
API Gateway Regional
DynamoDB PAY_PER_REQUEST
Amazon S3
CloudWatch Logs
3. Requisitos

Instalar:

Node.js 24+
pnpm 11+
AWS CLI
AWS SAM CLI

Verificar:

node --version
npm --version
pnpm --version

aws --version
sam --version

Versiones utilizadas durante la validación:

Node.js    v24.19.0
npm        11.17.0
pnpm       11.19.0

AWS CLI    2.36.28
AWS SAM    1.165.0

También se requiere una cuenta AWS con permisos suficientes para crear y modificar los recursos definidos por SAM.

4. Instalación

Desde la raíz del proyecto:

pnpm install
5. Estructura del proyecto
.
├── backend/
│   ├── src/
│   │   ├── application/
│   │   ├── domain/
│   │   ├── handlers/
│   │   └── infrastructure/
│   └── test/
│
├── frontend/
│   ├── approval/
│   ├── purchase-request/
│   ├── request-dashboard/
│   ├── shell/
│   └── shared/
│
├── scripts/
│   ├── backend-smoke-test.js
│   └── build-aws.js
│
├── docs/
├── openapi.yaml
├── template.yaml
├── samconfig.toml
├── package.json
├── pnpm-workspace.yaml
└── README.md
6. Validación local
Lint
pnpm lint

El comando ejecuta ESLint sobre los paquetes del workspace.

Tests
pnpm test

Los tests cubren backend y los microfrontends.

Build
pnpm build

Este comando construye:

backend
frontend/approval
frontend/purchase-request
frontend/request-dashboard
frontend/shell
7. Build específico para AWS

El proyecto incluye:

scripts/build-aws.js

Ejecutar:

pnpm build:aws

Este proceso:

Ejecuta el build del proyecto.
Ejecuta sam build.
Copia los archivos .afm requeridos por PDFKit al artefacto de Lambda.
Verifica que exista api.js.
Verifica que exista Helvetica.afm.

La copia de los assets de PDFKit es necesaria porque PDFKit utiliza archivos de fuentes estándar durante la generación del documento.

El artifact final se genera en:

.aws-sam/build/BackendApiFunction/
8. Validar SAM

Ejecutar:

sam validate --lint

Resultado esperado:

template.yaml is a valid SAM Template
9. Configuración AWS

La infraestructura está definida en:

template.yaml

Los principales recursos son:

BackendApiFunction
PurchaseApprovalApi
PurchaseApprovalTable
EvidenceBucket
BackendApiLogGroup

La Lambda utiliza:

Runtime: nodejs24.x
Architecture: arm64
Memory: 512 MB
Timeout: 30 seconds

DynamoDB utiliza:

PAY_PER_REQUEST

El bucket de evidencias utiliza:

SSE-S3

y una política de ciclo de vida para eliminar evidencias antiguas.

10. Generar la clave HMAC

La clave HMAC se utiliza para proteger las credenciales de aprobación.

No almacenar la clave en Git.

En PowerShell:

$hmacKey = node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

Verificar la longitud:

$hmacKey.Length

Resultado esperado:

43
11. Desplegar backend

Ejecutar:

sam deploy --parameter-overrides "ApprovalCredentialHmacKey=$hmacKey"

Stack:

purchase-approval

Región:

us-east-1

Verificar el stack:

aws cloudformation describe-stacks `
  --stack-name purchase-approval `
  --region us-east-1 `
  --query "Stacks[0].StackStatus"

Resultado esperado:

"UPDATE_COMPLETE"
12. URLs del entorno desplegado
Frontend

La aplicación pública se encuentra en:

http://purchase-approval-frontend-575749731843.s3-website-us-east-1.amazonaws.com/shell/

La entrada principal es:

/shell/index.html

El bucket está organizado por aplicaciones:

/shell/
/purchase-request/
/request-dashboard/
/approval/

La raíz del bucket:

http://purchase-approval-frontend-575749731843.s3-website-us-east-1.amazonaws.com/

no corresponde a la entrada de la aplicación.

Backend

API:

https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod

Endpoint principal:

https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod/api/solicitudes

Mailbox simulado:

https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod/mock-mail
13. Prueba gráfica completa del frontend

Esta es la prueba principal recomendada para demostrar la aplicación durante la prueba técnica o una entrevista.

El flujo completo es:

Crear solicitud
      ↓
Dashboard
      ↓
Tres aprobadores PENDING
      ↓
Obtener mensajes simulados
      ↓
Aprobador 1 → OTP → Approve
      ↓
Aprobador 2 → OTP → Approve
      ↓
Aprobador 3 → OTP → Approve
      ↓
COMPLETED
      ↓
Generación del PDF
      ↓
Download PDF
14. Paso 1 — Abrir el frontend

Abrir:

http://purchase-approval-frontend-575749731843.s3-website-us-east-1.amazonaws.com/shell/

Debe aparecer:

Purchase approvals

El Shell debe mostrar:

New request
Dashboard
15. Paso 2 — Crear una solicitud

Seleccionar:

New request

Completar el formulario.

Ejemplo:

Requester name:
Technical Assessment

Requester email:
assessment@example.com

Title:
Laptop purchase

Description:
Purchase of three laptops for the development team

Amount:
4500

Currency:
USD

Agregar exactamente tres aprobadores.

Ejemplo:

Approver 1
Name: Approver One
Email: approver1@example.com

Approver 2
Name: Approver Two
Email: approver2@example.com

Approver 3
Name: Approver Three
Email: approver3@example.com

Presionar:

Create request

Resultado esperado:

Request created

La solicitud queda inicialmente:

PENDING
16. Paso 3 — Verificar el Dashboard

Seleccionar:

Dashboard

La nueva solicitud debe aparecer.

Abrir el detalle.

Debe mostrarse:

Request status: PENDING

Y:

Approver One    PENDING
Approver Two    PENDING
Approver Three  PENDING
17. Paso 4 — Abrir el mailbox simulado

Abrir:

https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod/mock-mail

El endpoint devuelve los mensajes simulados enviados a los tres aprobadores.

Cada mensaje contiene:

Hello <approver>

Review request <requestId>:
<approval URL>

Your one-time code is <OTP>.
It expires in 3 minutes.

El mailbox se utiliza como sustituto controlado del envío real de correo electrónico.

18. Paso 5 — Obtener el enlace del primer aprobador

Tomar el mensaje correspondiente al primer aprobador.

Copiar:

approval URL

y:

OTP

No utilizar el OTP de otro aprobador.

Cada aprobador tiene credenciales independientes.

19. Paso 6 — Abrir la URL de aprobación

El enlace debe tener este formato:

http://purchase-approval-frontend-575749731843.s3-website-us-east-1.amazonaws.com/shell/#/approval/<TOKEN>

Ejemplo:

http://purchase-approval-frontend-575749731843.s3-website-us-east-1.amazonaws.com/shell/#/approval/yF8NDGeTU_IxA6hTeWWoHEbkLySLKOrLD0bB3dIAccg

El fragmento:

#/approval/

es intencional.

La URL se genera conceptualmente como:

${frontendOrigin}/shell/#/approval/${approvalToken}

El # permite utilizar el Hash Router de React dentro del S3 Website Endpoint.

No debe cambiarse a:

/shell/approval/<TOKEN>

porque esa ruta no representa el esquema utilizado por el Shell desplegado.

20. Paso 7 — Introducir el OTP

La pantalla de aprobación solicita:

One-time code

Introducir el OTP recibido en el mensaje correspondiente.

Ejemplo:

354386

El OTP tiene una validez de:

3 minutos

Si el OTP es correcto, se muestra el detalle de la compra.

21. Paso 8 — Aprobar

Después de validar el OTP aparecerán las opciones:

Approve
Reject

Seleccionar:

Approve

El estado del primer aprobador debe cambiar a:

SIGNED

La solicitud completa todavía debe permanecer:

PENDING

Esto es correcto porque todavía faltan dos aprobaciones.

22. Paso 9 — Aprobar al segundo responsable

Volver a:

/mock-mail

Localizar el mensaje del segundo aprobador.

Copiar:

approval URL
OTP

Abrir la URL.

Introducir el OTP.

Seleccionar:

Approve

El resultado esperado es:

Approver One    SIGNED
Approver Two    SIGNED
Approver Three  PENDING

La solicitud todavía debe permanecer:

PENDING
23. Paso 10 — Aprobar al tercer responsable

Volver nuevamente a:

/mock-mail

Localizar el mensaje del tercer aprobador.

Copiar:

approval URL
OTP

Abrir la URL.

Introducir el OTP.

Seleccionar:

Approve

Esta aprobación completa el flujo.

24. Paso 11 — Verificar COMPLETED

Volver al:

Dashboard

Abrir la solicitud.

Debe aparecer:

Request status: COMPLETED

Y:

Approver One    SIGNED
Approver Two    SIGNED
Approver Three  SIGNED

Después de la tercera firma:

PENDING
   ↓
COMPLETED

El backend genera automáticamente la evidencia PDF.

25. Paso 12 — Descargar el PDF

En el detalle de la solicitud debe aparecer:

Download PDF

Presionar el botón.

El backend genera una URL firmada de S3 y el navegador descarga la evidencia.

El PDF contiene información de:

Solicitud
Solicitante
Título
Descripción
Monto
Fecha
Aprobadores
Estado de aprobación
Nombre de los aprobadores
Timestamp de las aprobaciones
26. Prueba completa resumida

Para una demostración rápida:

1. Abrir /shell/
2. New request
3. Crear solicitud
4. Dashboard
5. Confirmar 3 aprobadores PENDING
6. Abrir /mock-mail
7. Copiar URL + OTP del aprobador 1
8. Abrir URL
9. Introducir OTP
10. Approve
11. Repetir con aprobador 2
12. Repetir con aprobador 3
13. Volver al Dashboard
14. Confirmar COMPLETED
15. Descargar PDF
16. Abrir PDF
27. Prueba de rechazo

También se puede demostrar el flujo de rechazo.

Pasos:

1. Crear una nueva solicitud.
2. Abrir el enlace de un aprobador.
3. Introducir su OTP.
4. Seleccionar Reject.

El aprobador debe cambiar a:

REJECTED

La solicitud no debe avanzar como una solicitud completamente aprobada.

28. Prueba de OTP inválido

Para verificar la protección mediante OTP:

1. Crear una solicitud.
2. Abrir un enlace de aprobación.
3. Introducir un OTP incorrecto.

El backend debe rechazar la validación.

El aprobador no debe acceder al detalle protegido ni ejecutar una aprobación válida.

29. Prueba de expiración del OTP

Los OTP tienen una validez de:

3 minutos

Después de expirar, el OTP deja de ser válido.

El backend rechaza el OTP y el flujo de aprobación no puede continuar con ese código.

30. Smoke test end-to-end

El proyecto incluye:

scripts/backend-smoke-test.js

Ejecutar:

node scripts/backend-smoke-test.js `
  https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod

El script ejecuta automáticamente:

Consulta el mailbox.
Crea una solicitud.
Genera exactamente tres aprobadores.
Obtiene los mensajes correspondientes.
Extrae los tokens.
Extrae los OTP.
Valida los tres OTP.
Ejecuta las tres aprobaciones.
Comprueba PENDING después de las dos primeras.
Comprueba COMPLETED después de la tercera.
Comprueba evidenceAvailable = true.
Consulta nuevamente la solicitud final.

Resultado esperado:

Prueba end-to-end completada correctamente.
31. API

Base URL:

https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod
Crear solicitud
POST /api/solicitudes
Listar solicitudes
GET /api/solicitudes
Obtener una solicitud
GET /api/solicitudes/{requestId}
Mailbox simulado
GET /mock-mail
Obtener sesión de aprobación
GET /api/approvals/{token}
Validar OTP
POST /api/approvals/{token}/otp

Body:

{
  "otp": "123456"
}
Aprobar
POST /api/approvals/{token}/approve
Rechazar
POST /api/approvals/{token}/reject
Descargar evidencia
GET /api/solicitudes/{requestId}/evidencia.pdf

El endpoint responde con una redirección hacia una URL firmada de Amazon S3.

32. CORS

El backend devuelve:

Access-Control-Allow-Origin
Access-Control-Allow-Headers
Access-Control-Allow-Methods

El origen público del frontend se utiliza para permitir las solicitudes desde el navegador.

El backend también procesa:

OPTIONS

para soportar el preflight CORS.

Ejemplo:

Invoke-WebRequest `
  "https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod/api/solicitudes" `
  -Method OPTIONS `
  -Headers @{
    Origin="http://purchase-approval-frontend-575749731843.s3-website-us-east-1.amazonaws.com"
    "Access-Control-Request-Method"="POST"
    "Access-Control-Request-Headers"="content-type"
  } `
  -UseBasicParsing

Resultado esperado:

StatusCode : 204

Y:

access-control-allow-origin:
http://purchase-approval-frontend-575749731843.s3-website-us-east-1.amazonaws.com
33. Generación de evidencia PDF

La generación de evidencia se ejecuta después de la tercera aprobación.

Flujo:

Approver 1
    ↓
SIGNED

Approver 2
    ↓
SIGNED

Approver 3
    ↓
SIGNED

    ↓

COMPLETED

    ↓

PDFKit

    ↓

Amazon S3

    ↓

Signed URL

    ↓

Frontend Download PDF

El PDF se almacena en S3 y no necesita que el bucket de evidencias sea público.

34. PDFKit y Lambda

PDFKit utiliza archivos .afm para sus fuentes estándar.

El proceso AWS utiliza:

scripts/build-aws.js

para copiar estos assets al artefacto de Lambda.

Entre ellos se valida:

Helvetica.afm

El build verifica que el archivo exista antes de considerar válido el artifact.

Esto evita errores de runtime como:

ENOENT: no such file or directory,
open '/var/task/data/Helvetica.afm'

La solución se encuentra en el proceso de empaquetado de AWS y no requiere modificar la lógica funcional de generación del PDF.

35. Seguridad

La aplicación utiliza:

HMAC para proteger las credenciales de aprobación.
Hash de tokens de aprobación.
Hash de OTP.
Expiración de OTP.
Límite de intentos de OTP.
Tokens únicos por aprobador.
URLs firmadas para las evidencias S3.
DynamoDB para persistencia.
IAM policies para acceso de Lambda a DynamoDB y S3.
NoEcho para el parámetro de CloudFormation correspondiente a la clave HMAC.

La clave HMAC no debe almacenarse en Git.

36. Persistencia

DynamoDB almacena la información de las solicitudes y aprobadores.

La tabla utiliza:

BillingMode:
PAY_PER_REQUEST

La estructura utiliza:

PK
SK
GSI1PK
GSI1SK

El índice secundario:

TokenLookup

permite localizar las solicitudes mediante los identificadores necesarios para el flujo de aprobación.

37. Almacenamiento de evidencias

Amazon S3 almacena los PDF generados.

El bucket utiliza:

Server-Side Encryption
SSE-S3

Las descargas utilizan URLs firmadas.

Esto permite mantener la evidencia protegida sin convertir el bucket en un recurso público.

38. Observabilidad

La Lambda utiliza CloudWatch Logs.

El grupo de logs se crea mediante:

BackendApiLogGroup

La retención configurada es corta para mantener bajo el costo del entorno de prueba.

Para consultar los grupos:

aws logs describe-log-groups `
  --log-group-name-prefix "/aws/lambda/" `
  --query "logGroups[].logGroupName" `
  --output table

Para consultar logs recientes:

aws logs tail "/aws/lambda/purchase-approval-BackendApiFunction-PJfHQHItU3BZ" `
  --since 10m `
  --format short
39. Comandos rápidos
Instalar dependencias
pnpm install
Lint
pnpm lint
Tests
pnpm test
Build
pnpm build
Build AWS
pnpm build:aws
Validar SAM
sam validate --lint
Generar HMAC
$hmacKey = node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
Deploy
sam deploy --parameter-overrides "ApprovalCredentialHmacKey=$hmacKey"
Smoke test
node scripts/backend-smoke-test.js `
  https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod
40. Checklist para la demostración

Antes de iniciar:

[ ] Frontend accesible.
[ ] API Gateway responde.
[ ] /mock-mail responde.
[ ] CORS configurado.
[ ] Crear solicitud desde New request.
[ ] Ver solicitud desde Dashboard.
[ ] Verificar tres aprobadores PENDING.
[ ] Obtener mensajes desde /mock-mail.
[ ] Aprobar aprobador 1.
[ ] Aprobar aprobador 2.
[ ] Aprobar aprobador 3.
[ ] Verificar COMPLETED.
[ ] Descargar PDF.
[ ] Abrir PDF y verificar evidencias.
41. Resultado funcional

El flujo completo implementado es:

                    ┌──────────────────┐
                    │  New request     │
                    └────────┬─────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │ Create request   │
                    └────────┬─────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │     PENDING      │
                    └────────┬─────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
        Approver 1      Approver 2      Approver 3
              │              │              │
             OTP            OTP            OTP
              │              │              │
           Approve        Approve        Approve
              │              │              │
              ▼              ▼              ▼
            SIGNED         SIGNED         SIGNED
              │              │              │
              └──────────────┼──────────────┘
                             │
                             ▼
                       ┌────────────┐
                       │ COMPLETED  │
                       └─────┬──────┘
                             │
                             ▼
                       ┌────────────┐
                       │ Generate   │
                       │    PDF     │
                       └─────┬──────┘
                             │
                             ▼
                       ┌────────────┐
                       │     S3     │
                       └─────┬──────┘
                             │
                             ▼
                       ┌────────────┐
                       │ Download   │
                       │    PDF     │
                       └────────────┘
42. Estado de las funcionalidades
Funcionalidad	Estado
Crear solicitud	✅
Tres aprobadores	✅
Mailbox simulado	✅
Enlace único por aprobador	✅
URL /shell/#/approval/{token}	✅
OTP	✅
OTP de 3 minutos	✅
Validación de OTP	✅
Aprobar	✅
Rechazar	✅
Dashboard	✅
Estado individual de aprobadores	✅
Estado COMPLETED	✅
Generación de PDF	✅
Almacenamiento PDF en S3	✅
Descarga PDF	✅
CORS	✅
AWS Lambda	✅
API Gateway	✅
DynamoDB	✅
S3	✅
Build AWS	✅
Assets PDFKit para Lambda	✅
Smoke test end-to-end	✅
Frontend público	✅
React Module Federation	✅
43. Flujo recomendado para la prueba técnica

Para demostrar la solución de forma clara:

1. Mostrar arquitectura.
2. Abrir el frontend público.
3. Crear una solicitud.
4. Mostrar el Dashboard.
5. Mostrar los tres aprobadores PENDING.
6. Abrir /mock-mail.
7. Mostrar el mensaje de cada aprobador.
8. Abrir el enlace del primer aprobador.
9. Introducir OTP.
10. Aprobar.
11. Repetir para el segundo aprobador.
12. Repetir para el tercer aprobador.
13. Mostrar COMPLETED.
14. Descargar el PDF.
15. Abrir el PDF.
16. Explicar que la evidencia está almacenada en S3.
17. Explicar que la persistencia está en DynamoDB.
18. Explicar que API Gateway expone la API y Lambda ejecuta la lógica.

De esta forma se demuestra tanto la funcionalidad solicitada como la arquitectura serverless utilizada.

44. Resumen

La aplicación implementa un flujo completo de aprobación de compras:

React
  ↓
Module Federation
  ↓
API Gateway
  ↓
Lambda
  ↓
DynamoDB
  ↓
OTP / Approval
  ↓
Three Approvers
  ↓
COMPLETED
  ↓
PDFKit
  ↓
S3
  ↓
Signed Download URL
  ↓
Frontend

El flujo puede validarse completamente desde la interfaz web desplegada en Amazon S3 y también mediante el smoke test end-to-end del backend.


### 🔎 Revisión específica de `TODO`

También tuve en cuenta lo que pediste: **no dejar comentarios tipo `TODO` dentro del README**.

Además, hay una distinción importante: el README puede estar limpio aunque el código tenga comentarios legítimos. Por ejemplo, el proyecto contiene comentarios técnicos normales como el de la configuración de almacenamiento local; eso **no es un TODO ni una tarea pendiente**. En el material actual tampoco debemos conservar el texto anterior que decía que el frontend público era un paso pendiente, porque ya comprobamos que está desplegado y funcionando. :contentReference[oaicite:2]{index=2}

Y la documentación de la prueba ahora coincide con los requisitos reales: tres aprobadores, OTP de tres minutos, vista de aprobación, estados `Pendiente/Firmado/Rechazado`, generación del PDF después de las tres firmas y botón de descarga. :contentReference[oaicite:3]{index=3}

**Una observación importante:** las URLs y nombres concretos de AWS que puse arriba corresponden al entorno que hemos venido validando (`55dcpw9sed...` y `purchase-approval-frontend-575749731843...`). Si ese stack/bucket cambia en otro despliegue, esos valores deberán actualizarse en el README.