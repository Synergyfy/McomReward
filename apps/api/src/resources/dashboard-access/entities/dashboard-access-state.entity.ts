import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity("dashboard_access_states")
export class DashboardAccessStateEntity {
  @PrimaryColumn({ type: "varchar", length: 32 })
  surface: string;

  @PrimaryColumn({ name: "entity_type", type: "varchar", length: 16 })
  entityType: string;

  @PrimaryColumn({ name: "entity_key", type: "varchar", length: 160 })
  entityKey: string;

  @Column({ type: "boolean", default: true })
  enabled: boolean;

  @Column({ name: "updated_by", type: "varchar", nullable: true })
  updatedBy: string | null;

  @Column({
    name: "updated_at",
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  updatedAt: Date;
}
