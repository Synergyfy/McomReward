import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Client } from "pg";
import {
  DASHBOARD_ACCESS_NOTIFY_CHANNEL,
  DashboardAccessService,
} from "./dashboard-access.service";

/**
 * Cross-instance cache invalidation via Postgres LISTEN/NOTIFY.
 * Startup is never blocked or crashed by an unavailable listener: the bounded
 * TTL fallback in DashboardAccessService bounds worst-case staleness.
 */
@Injectable()
export class DashboardAccessListenerService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(DashboardAccessListenerService.name);
  private client: Client | null = null;
  private destroyed = false;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private attempt = 0;
  private connecting = false;

  constructor(private readonly dashboardAccessService: DashboardAccessService) {}

  onModuleInit(): void {
    if (process.env.DASHBOARD_ACCESS_LISTENER_ENABLED === "false") return;
    if (process.env.NODE_ENV === "test") return;
    // Do not block Nest startup on the listener connection.
    void this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    this.destroyed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const client = this.client;
    this.client = null;
    if (client) {
      try {
        await client.end();
      } catch {
        // Ignore shutdown errors.
      }
    }
  }

  private async connect(): Promise<void> {
    if (this.destroyed || this.connecting) return;
    this.connecting = true;
    const client = new Client({
      host: process.env.POSTGRES_HOST || "localhost",
      port: Number(process.env.POSTGRES_PORT || 5432),
      user: process.env.POSTGRES_USERNAME || "postgres",
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_NAME || "postgres",
      application_name: "mcom-rewards-dashboard-access-listener",
      connectionTimeoutMillis: 5000,
    });

    let shouldReconnect = false;
    try {
      await client.connect();
      if (this.destroyed) {
        await client.end();
        return;
      }
      this.client = client;
      this.attempt = 0;

      client.on("notification", (message) => {
        if (message.channel === DASHBOARD_ACCESS_NOTIFY_CHANNEL) {
          this.dashboardAccessService.invalidateCache();
        }
      });
      client.on("error", (error) => {
        this.logger.warn(
          `Dashboard access listener connection error: ${error.message}`,
        );
        this.handleDisconnect(client);
      });
      client.on("end", () => {
        this.handleDisconnect(client);
      });

      await client.query(`LISTEN ${DASHBOARD_ACCESS_NOTIFY_CHANNEL}`);
      this.logger.log("Dashboard access cache listener connected.");
    } catch (error: any) {
      this.logger.warn(
        `Dashboard access listener unavailable; using TTL fallback: ${error?.message ?? error}`,
      );
      try {
        await client.end();
      } catch {
        // Ignore cleanup errors.
      }
      this.client = null;
      shouldReconnect = true;
    } finally {
      this.connecting = false;
      if (shouldReconnect) this.scheduleReconnect();
    }
  }

  private handleDisconnect(client: Client): void {
    if (this.client === client) this.client = null;
    if (!this.destroyed) this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.reconnectTimer || this.connecting) return;
    this.attempt = Math.min(this.attempt + 1, 6);
    const delayMs = Math.min(30_000, 500 * 2 ** (this.attempt - 1));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, delayMs);
    // Never keep a Node process alive solely for reconnection.
    if (typeof this.reconnectTimer.unref === "function") {
      this.reconnectTimer.unref();
    }
  }
}
