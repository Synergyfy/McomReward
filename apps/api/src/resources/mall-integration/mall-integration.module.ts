import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MallIntegrationService } from "./mall-integration.service";
import { MallIntegrationController } from "./mall-integration.controller";
import { ConfigModule } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { Participant } from "../participant/entities/participant.entity";
import { Business } from "../business/entities/business.entity";
import { CentralIntegrationModule } from "../central-integration/central-integration.module";

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    TypeOrmModule.forFeature([Participant, Business]),
    CentralIntegrationModule,
  ],
  controllers: [MallIntegrationController],
  providers: [MallIntegrationService],
  exports: [MallIntegrationService],
})
export class MallIntegrationModule {}
