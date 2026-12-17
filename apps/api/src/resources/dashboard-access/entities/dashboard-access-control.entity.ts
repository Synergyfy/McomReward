import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity("dashboard_access_control")
export class DashboardAccessControl {
  @PrimaryColumn({ type: "varchar", length: 64 })
  id: string;

  @Column({ type: "int", default: 0 })
  version: number;

  @Column({ name: "updated_by", type: "varchar", nullable: true })
  updatedBy: string | null;

  @Column({ name: "updated_by_name", type: "varchar", nullable: true })
  updatedByName: string | null;

  @Column({ name: "updated_by_email", type: "varchar", nullable: true })
  updatedByEmail: string | null;

  @Column({
    name: "updated_at",
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  updatedAt: Date;
}
