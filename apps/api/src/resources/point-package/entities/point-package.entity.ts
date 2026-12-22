import { Entity, Column, ManyToMany, JoinTable } from "typeorm";
import { AbstractBaseEntity } from "../../../database/entities/base.entity";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";

@Entity("point_packages")
export class PointPackage extends AbstractBaseEntity {
  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column({ type: "int" })
  points: number;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  price: number;

  @Column({ default: "GBP" })
  currency: string;

  @ManyToMany(() => Plan)
  @JoinTable({
    name: "point_package_plans",
    joinColumn: { name: "point_package_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "plan_id", referencedColumnName: "id" },
  })
  plans: Plan[];

  @ManyToMany(() => PlanVariant)
  @JoinTable({
    name: "point_package_plan_variants",
    joinColumn: { name: "point_package_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "planVariantId", referencedColumnName: "id" },
  })
  planVariants: PlanVariant[];

  @ManyToMany(() => AccessPassPlan)
  @JoinTable({
    name: "point_package_access_passes",
    joinColumn: { name: "point_package_id", referencedColumnName: "id" },
    inverseJoinColumn: {
      name: "accessPassPlanId",
      referencedColumnName: "id",
    },
  })
  accessPasses: AccessPassPlan[];

  @Column({ default: true })
  is_active: boolean;
}
