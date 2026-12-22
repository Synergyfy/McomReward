import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PointPackageService } from "./point-package.service";
import { PointPackageController } from "./point-package.controller";
import { PointPackage } from "./entities/point-package.entity";
import { BusinessPointPackage } from "./entities/business-point-package.entity";
import { Plan } from "../plans/entities/plan.entity";
import { PlanVariant } from "../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../access-passes/entities/access-pass-plan.entity";
import { AccessPassSubscription } from "../access-passes/entities/access-pass-subscription.entity";
import { PlansModule } from "../plans/plans.module";

import { PaymentModule } from "../payment/payment.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PointPackage,
      BusinessPointPackage,
      Plan,
      PlanVariant,
      AccessPassPlan,
      AccessPassSubscription,
    ]),
    PlansModule,
    PaymentModule,
  ],
  controllers: [PointPackageController],
  providers: [PointPackageService],
  exports: [PointPackageService],
})
export class PointPackageModule {}
