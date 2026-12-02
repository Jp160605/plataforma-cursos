import {
  CallHandler,
  Controller,
  ExecutionContext,
  Get,
  Global,
  Header,
  Injectable,
  Module,
  NestInterceptor,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Observable, tap } from 'rxjs';

@Injectable()
export class MetricsService {
  private readonly serviceName = 'certificates-service';
  private totalRequests = 0;
  private errorRequests = 0;
  private totalDurationMs = 0;

  record(statusCode: number, durationMs: number) {
    this.totalRequests += 1;
    this.totalDurationMs += durationMs;
    if (statusCode >= 400) {
      this.errorRequests += 1;
    }
  }

  getPrometheusMetrics(): string {
    const mem = process.memoryUsage();
    const uptime = Math.floor(process.uptime());
    const avgMs =
      this.totalRequests > 0
        ? (this.totalDurationMs / this.totalRequests).toFixed(2)
        : '0';

    return [
      `# HELP http_requests_total Total HTTP requests handled by ${this.serviceName}`,
      `# TYPE http_requests_total counter`,
      `http_requests_total{service="${this.serviceName}"} ${this.totalRequests}`,
      `# HELP http_requests_errors_total Total HTTP 4xx/5xx responses`,
      `# TYPE http_requests_errors_total counter`,
      `http_requests_errors_total{service="${this.serviceName}"} ${this.errorRequests}`,
      `# HELP http_request_duration_avg_ms Average HTTP request duration in ms`,
      `# TYPE http_request_duration_avg_ms gauge`,
      `http_request_duration_avg_ms{service="${this.serviceName}"} ${avgMs}`,
      `# HELP process_uptime_seconds Process uptime in seconds`,
      `# TYPE process_uptime_seconds gauge`,
      `process_uptime_seconds{service="${this.serviceName}"} ${uptime}`,
      `# HELP process_resident_memory_bytes Resident memory in bytes`,
      `# TYPE process_resident_memory_bytes gauge`,
      `process_resident_memory_bytes{service="${this.serviceName}"} ${mem.rss}`,
      '',
    ].join('\n');
  }
}

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const start = Date.now();
    const res = context.switchToHttp().getResponse<{ statusCode?: number }>();
    return next.handle().pipe(
      tap({
        next: () => this.metrics.record(res?.statusCode ?? 200, Date.now() - start),
        error: () => this.metrics.record(res?.statusCode ?? 500, Date.now() - start),
      }),
    );
  }
}

@Controller()
export class ObservabilityController {
  constructor(private readonly metrics: MetricsService) {}

  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'certificates-service',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  metricsEndpoint(): string {
    return this.metrics.getPrometheusMetrics();
  }
}

@Global()
@Module({
  controllers: [ObservabilityController],
  providers: [
    MetricsService,
    { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor },
  ],
  exports: [MetricsService],
})
export class ObservabilityModule {}
