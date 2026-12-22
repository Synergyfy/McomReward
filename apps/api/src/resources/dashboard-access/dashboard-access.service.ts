import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { createHmac } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { DataSource, EntityManager, Repository } from "typeorm";
import {
  AggregateSnapshot,
  applyRawChanges,
  CATALOG_VERSION,
  computeEffectiveImpactForSurface,
  computeImpactFromStates,
  computeRawDiff,
  DashboardAccessChange,
  DashboardAccessImpact,
  DashboardAccessState,
  DashboardAccessValidationError,
  getPageNode,
  getSection,
  isSurface,
  Surface,
  SurfaceImpact,
  validateChanges,
} from "@mcom/dashboard-access";
import { DashboardAccessAuditLog } from "./entities/dashboard-access-audit-log.entity";
import { DashboardAccessControl } from "./entities/dashboard-access-control.entity";
import { DashboardAccessStateEntity } from "./entities/dashboard-access-state.entity";
import {
  AuditQueryDto,
  SaveDashboardAccessDto,
} from "./dto/dashboard-access.dto";
import { AuthLike } from "@mcom/dashboard-access";

const CONTROL_ID = "global";
export const DASHBOARD_ACCESS_NOTIFY_CHANNEL = "dashboard_access_changed";
const PREVIEW_TOKEN_TYPE = "dashboard-access-preview";
const PREVIEW_TOKEN_SCOPE = "dashboard-access:preview";
const PREVIEW_TOKEN_ISSUER = "mcom-rewards-api";
const PREVIEW_TOKEN_AUDIENCE = "dashboard-access-preview";

function emptyImpact(): DashboardAccessImpact {
  return {
    newlyHidden: [],
    newlyAvailable: [],
    newlyHiddenCount: 0,
    newlyAvailableCount: 0,
    bySurface: {},
  };
}

@Injectable()
export class DashboardAccessService {
  private readonly logger = new Logger(DashboardAccessService.name);
  private cached: { snapshot: AggregateSnapshot; loadedAt: number } | null = null;
  private inFlight: Promise<AggregateSnapshot> | null = null;
  private cacheGeneration = 0;

  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    @InjectRepository(DashboardAccessAuditLog)
    private readonly auditRepository: Repository<DashboardAccessAuditLog>,
  ) {}

  /** TTL fallback for environments where LISTEN/NOTIFY is unavailable. */
  getCacheTtlMs(): number {
    const raw =
      this.configService.get<string>("DASHBOARD_ACCESS_CACHE_TTL_MS") ??
      process.env.DASHBOARD_ACCESS_CACHE_TTL_MS;
    if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
    return 15_000;
  }

  private getPreviewTtlSeconds(): number {
    const raw =
      this.configService.get<string>("DASHBOARD_ACCESS_PREVIEW_TOKEN_TTL_SECONDS") ??
      process.env.DASHBOARD_ACCESS_PREVIEW_TOKEN_TTL_SECONDS;
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed >= 30 && parsed <= 900) return parsed;
    return 300;
  }

  private filterKnownStates(states: DashboardAccessState[]): DashboardAccessState[] {
    return states.filter((state) => {
      if (!isSurface(state.surface)) return false;
      if (state.entityType === "section") {
        return Boolean(getSection(state.surface, state.entityKey));
      }
      if (state.entityType === "page") {
        return Boolean(getPageNode(state.surface, state.entityKey));
      }
      return false;
    });
  }

  private toDomainStates(rows: DashboardAccessStateEntity[]): DashboardAccessState[] {
    return rows
      .filter(
        (row) =>
          isSurface(row.surface) &&
          (row.entityType === "section" || row.entityType === "page"),
      )
      .map((row) => ({
        surface: row.surface as Surface,
        entityType: row.entityType as "section" | "page",
        entityKey: row.entityKey,
        enabled: Boolean(row.enabled),
      }));
  }

  private buildSnapshot(
    control: DashboardAccessControl,
    rows: DashboardAccessStateEntity[],
  ): AggregateSnapshot {
    return {
      version: control.version,
      catalogVersion: CATALOG_VERSION,
      updatedAt: control.updatedAt
        ? new Date(control.updatedAt).toISOString()
        : null,
      updatedBy: control.updatedBy ?? null,
      updatedByName: control.updatedByName ?? null,
      updatedByEmail: control.updatedByEmail ?? null,
      states: this.filterKnownStates(this.toDomainStates(rows)),
    };
  }

  /** Loads a consistent committed snapshot inside a REPEATABLE READ transaction. */
  async loadFreshSnapshot(): Promise<AggregateSnapshot> {
    const { control, rows } = await this.dataSource.transaction(
      "REPEATABLE READ",
      async (manager) => {
        const controlRepository = manager.getRepository(DashboardAccessControl);
        const stateRepository = manager.getRepository(DashboardAccessStateEntity);
        const controlRow = await controlRepository.findOne({
          where: { id: CONTROL_ID },
        });
        if (!controlRow) {
          throw new Error("Dashboard access control singleton is missing");
        }
        const stateRows = await stateRepository.find();
        return { control: controlRow, rows: stateRows };
      },
    );
    return this.buildSnapshot(control, rows);
  }

  async getCachedSnapshot(): Promise<AggregateSnapshot> {
    const ttl = this.getCacheTtlMs();
    if (this.cached && Date.now() - this.cached.loadedAt < ttl) {
      return this.cached.snapshot;
    }
    if (this.inFlight) return this.inFlight;

    const generation = this.cacheGeneration;
    let promise: Promise<AggregateSnapshot>;
    promise = this.loadFreshSnapshot()
      .then((snapshot) => {
        if (generation === this.cacheGeneration) {
          this.cached = { snapshot, loadedAt: Date.now() };
        }
        return snapshot;
      })
      .catch((error) => {
        this.logger.error(
          `Failed to load dashboard access snapshot: ${error?.message ?? error}`,
        );
        throw new ServiceUnavailableException({
          message: "Dashboard access state is temporarily unavailable.",
          code: "DASHBOARD_ACCESS_UNAVAILABLE",
        });
      })
      .finally(() => {
        if (this.inFlight === promise) this.inFlight = null;
      });
    this.inFlight = promise;
    return promise;
  }

  invalidateCache(): void {
    this.cacheGeneration += 1;
    this.cached = null;
  }

  primeCache(snapshot: AggregateSnapshot): void {
    this.cacheGeneration += 1;
    this.cached = {
      snapshot: {
        ...snapshot,
        states: this.filterKnownStates(snapshot.states),
      },
      loadedAt: Date.now(),
    };
  }

  async getSurfaceSnapshot(surface: Surface) {
    const snapshot = await this.getCachedSnapshot();
    return {
      surface,
      version: snapshot.version,
      catalogVersion: CATALOG_VERSION,
      states: snapshot.states.filter((state) => state.surface === surface),
    };
  }

  async getAdminSnapshot(): Promise<AggregateSnapshot> {
    return this.loadFreshSnapshot();
  }

  private rethrowValidation(error: unknown): never {
    if (error instanceof DashboardAccessValidationError) {
      throw new BadRequestException({
        message: error.message,
        code: error.code,
        details: error.details,
      });
    }
    throw error;
  }

  async previewChanges(changesInput: DashboardAccessChange[]) {
    let validated: DashboardAccessChange[];
    try {
      validated = validateChanges(changesInput);
    } catch (error) {
      this.rethrowValidation(error);
    }

    const snapshot = await this.loadFreshSnapshot();
    const rawChanges = computeRawDiff(snapshot.states, validated);
    const statesAfter = applyRawChanges(snapshot.states, rawChanges);
    const impact = computeImpactFromStates(snapshot.states, statesAfter);
    return {
      version: snapshot.version,
      catalogVersion: CATALOG_VERSION,
      changes: validated,
      rawChanges,
      impact,
    };
  }

  private async resolveActor(
    manager: EntityManager,
    actor: AuthLike | undefined,
  ): Promise<{ id: string | null; name: string | null; email: string | null }> {
    let adminName: string | null = null;
    let adminEmail: string | null = null;
    if (actor?.id) {
      try {
        const rows = await manager.query(
          'SELECT "name", "email" FROM "admins" WHERE "id" = $1 LIMIT 1',
          [actor.id],
        );
        if (Array.isArray(rows) && rows[0]) {
          adminName = rows[0].name ?? null;
          adminEmail = rows[0].email ?? null;
        }
      } catch {
        // Non-fatal: fall back to JWT identity claims.
      }
    }
    return {
      id: actor?.id ?? null,
      name: actor?.name || adminName || actor?.email || adminEmail || "Admin",
      email: actor?.email || adminEmail || null,
    };
  }

  async saveChanges(
    dto: SaveDashboardAccessDto,
    actor: AuthLike | undefined,
  ) {
    let validated: DashboardAccessChange[];
    try {
      validated = validateChanges(dto.changes);
    } catch (error) {
      this.rethrowValidation(error);
    }

    const result = await this.dataSource.transaction(
      "REPEATABLE READ",
      async (manager) => {
        const control = await manager
          .createQueryBuilder(DashboardAccessControl, "control")
          .setLock("pessimistic_write")
          .where("control.id = :id", { id: CONTROL_ID })
          .getOne();
        if (!control) {
          throw new ServiceUnavailableException({
            message: "Dashboard access state is temporarily unavailable.",
            code: "DASHBOARD_ACCESS_UNAVAILABLE",
          });
        }

        if (control.version !== dto.expectedVersion) {
          throw new ConflictException({
            message:
              "Dashboard access settings were updated by another administrator. Reload the latest version and review your draft.",
            code: "VERSION_CONFLICT",
            details: {
              currentVersion: control.version,
              expectedVersion: dto.expectedVersion,
            },
          });
        }

        if (dto.catalogVersion !== CATALOG_VERSION) {
          throw new ConflictException({
            message:
              "The dashboard catalog has changed since this page was loaded. Reload the page and review the latest catalog.",
            code: "CATALOG_VERSION_MISMATCH",
            details: {
              currentCatalogVersion: CATALOG_VERSION,
              providedCatalogVersion: dto.catalogVersion,
            },
          });
        }

        const stateRepository = manager.getRepository(
          DashboardAccessStateEntity,
        );
        const currentRows = await stateRepository.find();
        const currentStates = this.toDomainStates(currentRows);
        const rawChanges = computeRawDiff(currentStates, validated);

        if (rawChanges.length === 0) {
          return {
            changed: false,
            version: control.version,
            catalogVersion: CATALOG_VERSION,
            snapshot: this.buildSnapshot(control, currentRows),
            rawChanges: [] as DashboardAccessChange[],
            impact: emptyImpact(),
            audit: null as DashboardAccessAuditLog | null,
          };
        }

        const actorInfo = await this.resolveActor(manager, actor);
        const nextVersion = control.version + 1;
        const statesAfter = applyRawChanges(currentStates, rawChanges);
        const impact = computeImpactFromStates(currentStates, statesAfter);
        const now = new Date();

        for (const change of rawChanges) {
          await manager.query(
            `INSERT INTO "dashboard_access_states"
               ("surface", "entity_type", "entity_key", "enabled", "updated_by", "updated_at")
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT ("surface", "entity_type", "entity_key")
             DO UPDATE SET
               "enabled" = EXCLUDED."enabled",
               "updated_by" = EXCLUDED."updated_by",
               "updated_at" = EXCLUDED."updated_at"`,
            [
              change.surface,
              change.entityType,
              change.entityKey,
              change.enabled,
              actorInfo.id,
              now,
            ],
          );
        }

        await manager.query(
          `UPDATE "dashboard_access_control"
           SET "version" = $1,
               "updated_by" = $2,
               "updated_by_name" = $3,
               "updated_by_email" = $4,
               "updated_at" = $5
           WHERE "id" = $6`,
          [
            nextVersion,
            actorInfo.id,
            actorInfo.name,
            actorInfo.email,
            now,
            CONTROL_ID,
          ],
        );

        const auditRepository = manager.getRepository(DashboardAccessAuditLog);
        const audit = auditRepository.create({
          version: nextVersion,
          actorId: actorInfo.id,
          actorName: actorInfo.name,
          actorEmail: actorInfo.email,
          catalogVersion: CATALOG_VERSION,
          rawChanges,
          effectiveSummary: impact,
        });
        const savedAudit = await auditRepository.save(audit);

        // Emitted inside the transaction so Postgres delivers it on commit.
        await manager.query("SELECT pg_notify($1, $2)", [
          DASHBOARD_ACCESS_NOTIFY_CHANNEL,
          JSON.stringify({ version: nextVersion, actorId: actorInfo.id }),
        ]);

        const nextControl = Object.assign(new DashboardAccessControl(), control, {
          version: nextVersion,
          updatedBy: actorInfo.id,
          updatedByName: actorInfo.name,
          updatedByEmail: actorInfo.email,
          updatedAt: now,
        });

        const snapshot = this.buildSnapshotFromStates(
          nextControl,
          this.filterKnownStates(statesAfter),
        );

        return {
          changed: true,
          version: nextVersion,
          catalogVersion: CATALOG_VERSION,
          snapshot,
          rawChanges,
          impact,
          audit: savedAudit,
        };
      },
    );

    if (result.changed) {
      this.primeCache(result.snapshot);
    }
    return result;
  }

  private buildSnapshotFromStates(
    control: DashboardAccessControl,
    states: DashboardAccessState[],
  ): AggregateSnapshot {
    return {
      version: control.version,
      catalogVersion: CATALOG_VERSION,
      updatedAt: control.updatedAt
        ? new Date(control.updatedAt).toISOString()
        : null,
      updatedBy: control.updatedBy ?? null,
      updatedByName: control.updatedByName ?? null,
      updatedByEmail: control.updatedByEmail ?? null,
      states: this.filterKnownStates(states),
    };
  }

  async getAuditLogs(query: AuditQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const [data, total] = await this.auditRepository.findAndCount({
      order: { createdAt: "DESC", version: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit };
  }

  private getPreviewSigningKey(): Uint8Array {
    const baseSecret =
      this.configService.get<string>("jwt.secret") ||
      process.env.JWT_SECRET ||
      "";
    if (!baseSecret) {
      throw new ServiceUnavailableException({
        message: "Preview signing is not configured.",
        code: "PREVIEW_TOKEN_UNAVAILABLE",
      });
    }
    const derived = createHmac("sha256", baseSecret)
      .update("mcom-rewards:dashboard-access-preview:v1")
      .digest();
    return new Uint8Array(derived);
  }

  async mintPreviewToken(admin: AuthLike | undefined) {
    const ttl = this.getPreviewTtlSeconds();
    const now = Math.floor(Date.now() / 1000);
    const token = await new SignJWT({
      role: admin?.role ?? "Admin",
      email: admin?.email ?? null,
      scope: PREVIEW_TOKEN_SCOPE,
      tokenType: PREVIEW_TOKEN_TYPE,
    })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(admin?.id ?? "admin")
      .setIssuer(PREVIEW_TOKEN_ISSUER)
      .setAudience(PREVIEW_TOKEN_AUDIENCE)
      .setIssuedAt(now)
      .setExpirationTime(now + ttl)
      .sign(this.getPreviewSigningKey());
    return {
      token,
      expiresAt: new Date((now + ttl) * 1000).toISOString(),
      expiresInSeconds: ttl,
    };
  }

  async verifyPreviewToken(token: string) {
    try {
      const { payload } = await jwtVerify(token, this.getPreviewSigningKey(), {
        algorithms: ["HS256"],
        audience: PREVIEW_TOKEN_AUDIENCE,
        issuer: PREVIEW_TOKEN_ISSUER,
      });
      if (
        payload.tokenType !== PREVIEW_TOKEN_TYPE ||
        payload.scope !== PREVIEW_TOKEN_SCOPE
      ) {
        throw new Error("Invalid preview token claims");
      }
      return {
        valid: true,
        expiresAt: payload.exp
          ? new Date(payload.exp * 1000).toISOString()
          : null,
      };
    } catch {
      throw new UnauthorizedException({
        message: "Preview token is invalid or expired.",
        code: "PREVIEW_TOKEN_INVALID",
      });
    }
  }

  /** Exposed for unit tests that verify impact calculation. */
  computeSurfaceImpact(
    surface: Surface,
    before: DashboardAccessState[],
    after: DashboardAccessState[],
  ): SurfaceImpact {
    return computeEffectiveImpactForSurface(surface, before, after);
  }
}
