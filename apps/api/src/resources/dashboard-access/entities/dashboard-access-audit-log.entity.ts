import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from "typeorm";

@Entity("dashboard_access_audit_logs")
export class DashboardAccessAuditLog {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "int" })
  version: number;

  @Column({ name: "actor_id", type: "varchar", nullable: true })
  actorId: string | null;

  @Column({ name: "actor_name", type: "varchar", nullable: true })
  actorName: string | null;

  @Column({ name: "actor_email", type: "varchar", nullable: true })
  actorEmail: string | null;

  @Column({ name: "catalog_version", type: "varchar" })
  catalogVersion: string;

  @Column({ name: "raw_changes", type: "jsonb", default: () => "'[]'::jsonb" })
  rawChanges: unknown;

  @Column({
    name: "effective_summary",
    type: "jsonb",
    default: () => "'{}'::jsonb",
  })
  effectiveSummary: unknown;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
