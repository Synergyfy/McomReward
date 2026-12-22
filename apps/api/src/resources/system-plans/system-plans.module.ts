import { Module } from "@nestjs/common";
import { SystemPlansService } from "./system-plans.service";
import { SystemPlansController } from "./system-plans.controller";
import { PlansModule } from "../plans/plans.module";

@Module({
  imports: [PlansModule],
  controllers: [SystemPlansController],
  providers: [SystemPlansService],
})
export class SystemPlansModule {}
