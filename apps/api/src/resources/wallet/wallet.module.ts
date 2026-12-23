import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { WalletService } from "./wallet.service";
import { WalletController } from "./wallet.controller";
import { WalletCronService } from "./wallet-cron.service";
import { McomWalletPartnerService } from "./mcom-wallet-partner.service";
import { BusinessWallet } from "./entities/business-wallet.entity";
import { WalletTransaction } from "./entities/wallet-transaction.entity";
import { PlanSubscription } from "../plans/entities/plan-subscription.entity";
import { Business } from "../business/entities/business.entity";
import { Participant } from "../participant/entities/participant.entity";
import { AccessPassSubscription } from "../access-passes/entities/access-pass-subscription.entity";
import { CentralIntegrationModule } from "../central-integration/central-integration.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BusinessWallet,
      WalletTransaction,
      PlanSubscription,
      Business,
      Participant,
      AccessPassSubscription,
    ]),
    CentralIntegrationModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [WalletController],
  providers: [WalletService, WalletCronService, McomWalletPartnerService],
  exports: [WalletService, McomWalletPartnerService],
})
export class WalletModule {}
