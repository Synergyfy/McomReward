import { Controller, Get, Logger, UseGuards, Req } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { MallIntegrationService } from "./mall-integration.service";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Public } from "../../common/decorators/public.decorator";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { Participant } from "../participant/entities/participant.entity";
import { Business } from "../business/entities/business.entity";
import { CentralIntegrationService } from "../central-integration/central-integration.service";

@ApiTags("mall-integration")
@ApiBearerAuth()
@Controller("mall-integration")
export class MallIntegrationController {
  private readonly logger = new Logger(MallIntegrationController.name);

  constructor(
    private readonly mallIntegrationService: MallIntegrationService,
    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    private readonly centralIntegration: CentralIntegrationService,
  ) {}

  @ApiOperation({ summary: "Get SSO login URL for McomMall" })
  @UseGuards(JwtAuthGuard)
  @Get("sso-url")
  async getSsoUrl(@Req() req: any) {
    const user = req.user;
    const participant = await this.participantRepository.findOne({
      where: { id: user.id },
    });
    const business = participant
      ? null
      : await this.businessRepository.findOne({ where: { id: user.id } });
    const localUser = participant ?? business;

    let centralUserId = localUser?.mcomUserId?.trim();
    if (!centralUserId && user.email) {
      try {
        const resolved = await this.centralIntegration.resolveRecipient({
          email: user.email,
        });
        centralUserId = resolved?.mcomUserId?.trim();
        if (centralUserId && localUser && !localUser.mcomUserId) {
          localUser.mcomUserId = centralUserId;
          if (localUser instanceof Participant) {
            await this.participantRepository.save(localUser);
          } else if (localUser instanceof Business) {
            await this.businessRepository.save(localUser);
          }
        }
      } catch (error: any) {
        this.logger.warn(
          `Could not resolve Central user for Mall SSO (${user.email}): ${error?.message}`,
        );
      }
    }

    const role =
      user.role === "Business"
        ? "business"
        : user.role === "Participant"
          ? "participant"
          : String(user.role || "").toLowerCase();

    return this.mallIntegrationService.generateSsoToken({
      email: user.email,
      name: localUser?.name || user.name || user.email,
      role,
      phoneNumber: (localUser as any)?.phoneNumber,
      centralUserId: centralUserId || user.id,
    });
  }

  @Public()
  @Get("plans")
  @ApiOperation({ summary: "Get plans from MCOM Mall" })
  async getMallPlans() {
    return this.mallIntegrationService.getMallPlans();
  }
}
