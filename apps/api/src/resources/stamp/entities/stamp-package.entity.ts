import { Entity, Column, ManyToMany, JoinTable, OneToMany } from "typeorm";
import { ApiProperty } from "@nestjs/swagger";
import { AbstractBaseEntity } from "../../../database/entities/base.entity";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import { BusinessStampPackage } from "./business-stamp-package.entity";

@Entity("stamp_packages")
export class StampPackage extends AbstractBaseEntity {
  @ApiProperty({ description: "The name of the stamp package" })
  @Column()
  name: string;

  @ApiProperty({ description: "The number of stamps in the package" })
  @Column({ type: "int" })
  stamps: number;

  @ApiProperty({
    description: "The price of the stamp package",
    example: 19.99,
  })
  @Column({ type: "decimal", precision: 10, scale: 2 })
  price: number;

  @ApiProperty({ description: "Whether the package is active" })
  @Column({ default: true })
  is_active: boolean;

  @ManyToMany(() => Plan)
  @JoinTable({
    name: "stamp_package_plans",
    joinColumn: { name: "stamp_package_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "plan_id", referencedColumnName: "id" },
  })
  plans: Plan[];

  @ManyToMany(() => PlanVariant)
  @JoinTable({
    name: "stamp_package_plan_variants",
    joinColumn: { name: "stamp_package_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "planVariantId", referencedColumnName: "id" },
  })
  planVariants: PlanVariant[];

  @ManyToMany(() => AccessPassPlan)
  @JoinTable({
    name: "stamp_package_access_passes",
    joinColumn: { name: "stamp_package_id", referencedColumnName: "id" },
    inverseJoinColumn: {
      name: "accessPassPlanId",
      referencedColumnName: "id",
    },
  })
  accessPasses: AccessPassPlan[];

  @OneToMany(
    () => BusinessStampPackage,
    (businessPackage) => businessPackage.package,
  )
  businessPackages: BusinessStampPackage[];
}
