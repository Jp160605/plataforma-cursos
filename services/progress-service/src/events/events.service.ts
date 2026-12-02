import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';

export const EVENTS_EXCHANGE = 'cursos.events';

@Injectable()
export class EventsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventsService.name);
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;
  private readonly subscriptions: Array<{
    queue: string;
    routingKey: string;
    handler: (payload: Record<string, unknown>) => Promise<void>;
  }> = [];

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.connect();
  }

  private async connect() {
    const url = this.configService.get<string>(
      'RABBITMQ_URL',
      'amqp://cursos_mq:cursos_mq_pass@localhost:5672',
    );
    try {
      this.connection = await amqp.connect(url);
      this.channel = await this.connection.createChannel();
      await this.channel.assertExchange(EVENTS_EXCHANGE, 'topic', {
        durable: true,
      });
      this.logger.log(`Conectado a RabbitMQ (${EVENTS_EXCHANGE})`);

      for (const sub of this.subscriptions) {
        await this.bindConsumer(sub.queue, sub.routingKey, sub.handler);
      }
    } catch (err) {
      this.logger.warn(
        `No se pudo conectar a RabbitMQ al iniciar: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async bindConsumer(
    queue: string,
    routingKey: string,
    handler: (payload: Record<string, unknown>) => Promise<void>,
  ) {
    if (!this.channel) return;
    await this.channel.assertQueue(queue, { durable: true });
    await this.channel.bindQueue(queue, EVENTS_EXCHANGE, routingKey);
    await this.channel.consume(queue, async (msg) => {
      if (!msg) return;
      try {
        const parsed = JSON.parse(msg.content.toString('utf8')) as Record<
          string,
          unknown
        >;
        await handler(parsed);
        this.channel?.ack(msg);
      } catch (err) {
        this.logger.error(
          `Error procesando mensaje en ${queue}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
        this.channel?.nack(msg, false, false);
      }
    });
    this.logger.log(`Suscrito a ${routingKey} (cola ${queue})`);
  }

  async subscribe(
    queue: string,
    routingKey: string,
    handler: (payload: Record<string, unknown>) => Promise<void>,
  ) {
    this.subscriptions.push({ queue, routingKey, handler });
    if (this.channel) {
      await this.bindConsumer(queue, routingKey, handler);
    }
  }

  async publish(routingKey: string, payload: Record<string, unknown>) {
    try {
      if (!this.channel) {
        await this.connect();
      }
      if (!this.channel) return false;
      const body = Buffer.from(JSON.stringify(payload));
      this.channel.publish(EVENTS_EXCHANGE, routingKey, body, {
        contentType: 'application/json',
        persistent: true,
      });
      this.logger.log(`Evento publicado: ${routingKey}`);
      return true;
    } catch (err) {
      this.logger.error(
        `Error publicando evento ${routingKey}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return false;
    }
  }

  async onModuleDestroy() {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }
}
