# Purchase Approval Serverless

Aplicación serverless para gestionar solicitudes de compra que requieren aprobación de tres responsables, validación mediante OTP y generación de evidencia PDF almacenada en Amazon S3.

La solución utiliza Node.js, TypeScript y AWS SAM, con Lambda, API Gateway, DynamoDB y S3. El backend fue validado end-to-end en AWS, incluyendo el flujo de tres aprobaciones y la generación de evidencia PDF.

## Arquitectura

```text
Cliente / Frontend
       |
       v
Amazon API Gateway (REST regional)
       |
       v
AWS Lambda (Node.js 24 / ARM64)
       |
       +----------------------+
       |                      |
       v                      v
Amazon DynamoDB          Amazon S3
Solicitudes + OTPs       Evidencia PDF
       |
       v
Mailbox simulado
```

### Recursos AWS

- AWS Lambda
- Amazon API Gateway
- Amazon DynamoDB
- Amazon S3
- AWS CloudFormation / AWS SAM
- Amazon CloudWatch Logs
- IAM execution role/policies

La tabla de DynamoDB utiliza `PAY_PER_REQUEST` y el bucket de S3 aplica una política de ciclo de vida para eliminar evidencia antigua.

## Estructura del proyecto

```text
.
├── backend/
│   ├── src/
│   │   ├── application/
│   │   ├── domain/
│   │   ├── handlers/
│   │   └── infrastructure/
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── shell/
│   ├── approval/
│   ├── purchase-request/
│   ├── request-dashboard/
│   └── shared/
├── scripts/
│   ├── build-aws.js
│   └── backend-smoke-test.js
├── template.yaml
├── package.json
└── pnpm-lock.yaml
```

## Requisitos

- Node.js 24+
- pnpm 11+
- AWS CLI
- AWS SAM CLI
- Una cuenta AWS con permisos para desplegar el stack

### Compatibilidad de los comandos

Los comandos de desarrollo y la prueba end-to-end están pensados para Windows, macOS y Linux.

En particular, la prueba del backend **no depende de PowerShell, Bash, `cmd.exe`, `curl` ni de comandos específicos del sistema operativo**. Utiliza Node.js y la API estándar `fetch`, disponible en Node.js 24.

Los comandos de AWS (`aws`, `sam`) también son multiplataforma, siempre que AWS CLI y AWS SAM CLI estén correctamente instalados y configurados.

## Instalación

Instalar dependencias:

```text
pnpm install
```

## Validación local

Ejecutar lint:

```text
pnpm lint
```

Ejecutar pruebas automatizadas:

```text
pnpm test
```

Construir todo el workspace:

```text
pnpm build
```

## Build para AWS

El proyecto incluye un flujo de build reproducible:

```text
pnpm build:aws
```

Este comando:

1. Construye los paquetes backend y frontend.
2. Ejecuta `sam build`.
3. Copia los assets `.afm` que PDFKit necesita durante el runtime de Lambda.
4. Verifica que el artifact de Lambda contiene `api.js`.
5. Verifica que `Helvetica.afm` está presente.

El proceso mantiene el builder estándar de AWS SAM/ESBuild para la función y agrega únicamente los assets estáticos que PDFKit requiere.

Validar el template:

```text
sam validate
```

## Despliegue

### 1. Generar una clave HMAC

No almacenar esta clave en Git ni compartirla.

Generar la clave con Node.js:

```text
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Copiar el valor generado.

### 2. Desplegar

Sustituir `<HMAC_KEY>` por el valor generado:

```text
sam deploy --parameter-overrides "ApprovalCredentialHmacKey=<HMAC_KEY>"
```

El valor `base64url` generado solo contiene caracteres seguros para este comando y evita depender de sintaxis distinta entre shells.

Stack de referencia:

```text
Stack:  purchase-approval
Region: us-east-1
```

### 3. Verificar el stack

```text
aws cloudformation describe-stacks --stack-name purchase-approval --region us-east-1 --query "Stacks[0].StackStatus"
```

Estado esperado:

```text
"UPDATE_COMPLETE"
```

## Prueba del backend después del despliegue

### Opción recomendada: smoke test end-to-end multiplataforma

El proyecto incluye:

```text
scripts/backend-smoke-test.js
```

Ejecutar:

```text
node scripts/backend-smoke-test.js https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod
```

No se requiere PowerShell, Bash, `curl`, Postman ni conocimiento previo de OTPs.

El script realiza automáticamente:

1. Consulta el mailbox simulado.
2. Crea una solicitud con exactamente tres aprobadores.
3. Obtiene los tres mensajes generados para esa nueva solicitud.
4. Extrae los tokens y OTP.
5. Valida el OTP de cada aprobador.
6. Ejecuta las tres aprobaciones.
7. Comprueba que las dos primeras dejan la solicitud en `PENDING`.
8. Comprueba que la tercera cambia el estado a `COMPLETED`.
9. Comprueba `evidenceAvailable = true`.
10. Consulta la solicitud final y vuelve a validar el estado.

Resultado esperado:

```text
Prueba end-to-end completada correctamente.
```

La prueba también imprime el `Request ID` generado para que el entrevistador pueda inspeccionar la solicitud posteriormente.

## Pruebas manuales de API

Para pruebas manuales puede utilizarse cualquier cliente HTTP, por ejemplo:

- `curl`
- Postman
- Insomnia
- un navegador para endpoints GET

### Obtener el mailbox simulado

```text
GET /mock-mail
```

### Crear una solicitud

```text
POST /api/solicitudes
Content-Type: application/json
```

Payload:

```json
{
  "requester": {
    "name": "Technical Assessment",
    "email": "assessment@example.com"
  },
  "title": "Interview Backend Test",
  "description": "End-to-end serverless approval validation",
  "amount": 1500,
  "currency": "USD",
  "approvers": [
    {
      "name": "Approver One",
      "email": "approver1@example.com"
    },
    {
      "name": "Approver Two",
      "email": "approver2@example.com"
    },
    {
      "name": "Approver Three",
      "email": "approver3@example.com"
    }
  ]
}
```

Respuesta esperada:

```text
HTTP 201
```

### Obtener una sesión de aprobación

```text
GET /api/approvals/{TOKEN}
```

### Validar OTP

```text
POST /api/approvals/{TOKEN}/otp
Content-Type: application/json
```

Payload:

```json
{
  "otp": "123456"
}
```

Respuesta esperada:

```text
HTTP 200
```

### Aprobar

```text
POST /api/approvals/{TOKEN}/approve
```

Las dos primeras aprobaciones deben mantener:

```json
{
  "status": "PENDING",
  "evidenceAvailable": false
}
```

La tercera debe producir:

```json
{
  "status": "COMPLETED",
  "evidenceAvailable": true
}
```

### Consultar la solicitud final

```text
GET /api/solicitudes/{REQUEST_ID}
```

Estado esperado:

```json
{
  "status": "COMPLETED",
  "evidenceAvailable": true
}
```

## Referencia de API

| Método | Ruta | Propósito |
|---|---|---|
| `POST` | `/api/solicitudes` | Crear una solicitud |
| `GET` | `/api/solicitudes` | Listar solicitudes |
| `GET` | `/api/solicitudes/{id}` | Consultar una solicitud |
| `GET` | `/mock-mail` | Consultar correos simulados |
| `GET` | `/api/approvals/{token}` | Obtener la sesión de aprobación |
| `POST` | `/api/approvals/{token}/otp` | Validar OTP |
| `POST` | `/api/approvals/{token}/approve` | Aprobar |
| `POST` | `/api/approvals/{token}/reject` | Rechazar |
| `GET` | `/api/solicitudes/{id}/evidencia.pdf` | Obtener URL firmada de descarga |

## Generación de evidencia

Cuando el tercer aprobador completa el flujo:

1. La solicitud pasa a `COMPLETED`.
2. El backend genera el PDF mediante PDFKit.
3. El PDF se almacena en S3 como `evidence/<requestId>.pdf`.
4. La clave de evidencia se guarda en DynamoDB.
5. La API devuelve `evidenceAvailable: true`.

### Particularidad de PDFKit en Lambda

PDFKit utiliza archivos estáticos `.afm` durante el runtime. El build `scripts/build-aws.js` copia estos assets al artifact generado por SAM y valida explícitamente la presencia de `Helvetica.afm`.

Esto resuelve la diferencia entre una ejecución local y el filesystem disponible dentro de Lambda sin modificar la lógica de negocio.

## Pruebas automatizadas

Ejecutar:

```text
pnpm lint
```

```text
pnpm test
```

```text
pnpm build
```

```text
pnpm build:aws
```

## Seguridad

- La clave HMAC se suministra mediante parámetro CloudFormation con `NoEcho`.
- Los tokens de aprobación y OTP no se exponen en las respuestas públicas normales de solicitudes.
- El rol de ejecución de Lambda se limita a la tabla DynamoDB y al bucket de evidencia utilizados por la aplicación.
- La evidencia PDF se almacena en S3 y no requiere hacer público el bucket.
- Las descargas de evidencia utilizan URLs firmadas.
- No se deben subir secretos al repositorio.

## Costos y alcance de la infraestructura

La arquitectura está diseñada para mantener una huella pequeña:

- Lambda ARM64.
- API Gateway Regional.
- DynamoDB `PAY_PER_REQUEST`.
- Un bucket de evidencia.
- Retención corta de CloudWatch Logs.
- Sin EC2.
- Sin RDS.
- Sin NAT Gateway.
- Sin ECS/Fargate.
- Sin infraestructura always-on innecesaria.

Una cuenta AWS con facturación activa puede generar cargos por uso real; la arquitectura evita recursos de costo fijo y mantiene el tráfico de la prueba muy bajo.

## Estado del frontend

El backend API está desplegado y validado end-to-end en AWS, incluyendo:

```text
Creación de solicitud       ✅
Mailbox simulado            ✅
OTP                         ✅
Tres aprobaciones           ✅
COMPLETED                   ✅
Generación de PDF           ✅
S3 evidence                 ✅
evidenceAvailable=true      ✅
```

Los paquetes frontend compilan correctamente. El despliegue público del frontend y la sustitución de los enlaces simulados `localhost:3000` por una URL pública siguen siendo el paso pendiente.

## Comandos rápidos para el entrevistador

### Validar el proyecto

```text
pnpm install
pnpm lint
pnpm test
pnpm build
pnpm build:aws
sam validate
```

### Desplegar

```text
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
sam deploy --parameter-overrides "ApprovalCredentialHmacKey=<HMAC_KEY>"
```

### Probar todo el backend, sin comandos específicos del sistema operativo

```text
node scripts/backend-smoke-test.js https://55dcpw9sed.execute-api.us-east-1.amazonaws.com/Prod
```

La prueba end-to-end genera automáticamente una solicitud nueva y obtiene sus propios tokens y OTPs, por lo que el entrevistador no necesita copiar valores de una ejecución anterior.
