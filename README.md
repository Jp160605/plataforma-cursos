# Plataforma de Cursos con Progreso y Certificados (Microservicios)

Plataforma web basada en arquitectura de microservicios con base de datos independiente por servicio, autenticación JWT + refresh tokens en Redis, eventos asíncronos con RabbitMQ, almacenamiento S3 para videos y diplomas PDF, API Gateway con Traefik y observabilidad con Prometheus, Grafana y Loki.

---

## Arquitectura y Servicios

| Componente | Puerto | Base de datos / Rol |
|---|---|---|
| **API Gateway (Traefik)** | `80` (API) / `8080` (Dashboard) | Enruta `/api/{auth,courses,progress,certificates,payments,assessments}` |
| **Frontend (React + Vite)** | `5173` | Catálogo/Pagos (`/`), Aula Alumno (`/alumno`), Verificación (`/verificar`), Panel Instructor (`/instructor`) |
| `auth-service` (NestJS) | `3001` | `auth_db` (`5432`) + Redis (`6379`) — Registro, login, JWT, refresh, logout y roles (`ALUMNO`, `INSTRUCTOR`, `ADMIN`) |
| `courses-service` (NestJS) | `3002` | `courses_db` (`5433`) + S3 — CRUD de cursos, módulos, lecciones (`VIDEO`, `TEXT`, `QUIZ`), subida/streaming de video |
| `progress-service` (NestJS) | `3003` | `progress_db` (`5434`) + RabbitMQ — Inscripciones (`Enrollment`), `ProgresoPolicy`, cálculo de `%` |
| `certificates-service` (NestJS) | `3004` | `certificates_db` (`5436`) + RabbitMQ + S3 — PDFKit, almacenamiento S3 y verificación pública |
| `payments-service` (NestJS) | `3005` | `payments_db` (`5437`) + RabbitMQ — Pagos simulados y emisión de `inscripcion.creada` |
| `assessments-service` (NestJS) | `3006` | `assessments_db` (`5435`) — Quizzes, preguntas, respuestas y calificación automática |
| **RabbitMQ** | `5672` / `15672` (UI) | Exchange `cursos.events` (`inscripcion.creada` → progreso; `curso.completado` → certificado PDF) |
| **LocalStack S3** | `4566` | Bucket `cursos-media` (videos de lecciones y PDFs de certificados; compatible con MinIO) |
| **Prometheus / Grafana / Loki** | `9090` / `3008` / `3100` | Scraping de `/metrics` en los 6 microservicios y Traefik; Grafana preconfigurado (`admin`/`admin`) |

---

## Cómo ejecutar en desarrollo (Windows / PowerShell)

1. Asegúrate de tener **Docker Desktop** abierto.
2. Copia `.env.example` a `.env` en la raíz y dentro de cada carpeta en `services/*` (asegúrate de usar el mismo `DB_USER`, `DB_PASSWORD`, `REDIS_PASSWORD` y `JWT_ACCESS_SECRET`).
3. Levanta toda la plataforma:
   ```powershell
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
   .\start-platform.ps1
   ```
4. Abre la app en `http://localhost:5173`.
5. Para detener todo:
   ```powershell
   .\stop-platform.ps1
   ```

## Cómo ejecutar 100% en Docker (Full Stack)

```powershell
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

---

## Pruebas (Jest + Testcontainers)

### Pruebas unitarias en los 6 microservicios
```powershell
foreach ($s in @("auth-service","courses-service","progress-service","assessments-service","certificates-service","payments-service")) {
  Set-Location ".\services\$s"
  npm test
  Set-Location ..\..
}
```

### Prueba de integración con Testcontainers (PostgreSQL real en Docker)
```powershell
cd services/progress-service
npm run test:integration
```

---

## Paneles útiles locales
- **Aplicación Web:** `http://localhost:5173`
- **API Gateway (Traefik Dashboard):** `http://localhost:8080`
- **RabbitMQ Management:** `http://localhost:15672`
- **Prometheus:** `http://localhost:9090`
- **Grafana:** `http://localhost:3008` (usuario `admin`, contraseña `admin`; datasources Prometheus y Loki preconfigurados)
