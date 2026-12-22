import { Test, TestingModule } from "@nestjs/testing";
import { CampaignService } from "./campaign.service";
import { getRepositoryToken } from "@nestjs/typeorm";
import { Campaign } from "./entities/campaign.entity";
import { Business } from "../business/entities/business.entity";
import { Reward } from "../rewards/entities/reward.entity";
import { BusinessReward } from "../rewards/entities/business-reward.entity";
import { BusinessCampaign } from "./entities/business-campaign.entity";
import { PointHistory } from "../participant-campaign-balance/entities/point-history.entity";
import { Participant } from "../participant/entities/participant.entity";
import { Staff } from "../staff/entities/staff.entity";
import { WishlistAggregate } from "../wishlist/entities/wishlist-aggregate.entity";
import { WishlistItem } from "../wishlist/entities/wishlist-item.entity";
import { Plan } from "../plans/entities/plan.entity";
import { PlanVariant } from "../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../access-passes/entities/access-pass-plan.entity";
import { ParticipantCampaignBalance } from "../participant-campaign-balance/entities/participant-campaign-balance.entity";
import { PlanSubscription } from "../plans/entities/plan-subscription.entity";
import { MailService } from "../../mail/mail.service";
import { Role } from "../../common/role.enum";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { CreateCampaignAdminDto } from "./dto/create-campaign-admin.dto";
import { TierProgressionService } from "../tier-progression/tier-progression.service";
import { CapabilityService } from "../capability/capability.service";
import { PartnerIssuanceMetricsService } from "../partner-rewards/services/partner-issuance-metrics.service";

describe("CampaignService - Target Plan Validation", () => {
  let service: CampaignService;
  let campaignRepository: any;
  let planRepository: any;
  let rewardRepository: any;

  const mockCampaignRepository = {
    create: jest.fn().mockImplementation((dto) => dto),
    save: jest
      .fn()
      .mockImplementation((campaign) =>
        Promise.resolve({ id: "campaign-id", ...campaign }),
      ),
    findAndCount: jest.fn(),
    findOne: jest.fn(),
  };

  const mockPlanRepository = {
    find: jest.fn(),
  };

  const mockPlanVariantRepository = {
    find: jest.fn(),
  };

  const mockAccessPassPlanRepository = {
    find: jest.fn().mockResolvedValue([]),
  };

  const mockRewardRepository = {
    findBy: jest.fn(),
  };

  const mockBusinessRepository = {
    findOneBy: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CampaignService,
        {
          provide: getRepositoryToken(Campaign),
          useValue: mockCampaignRepository,
        },
        {
          provide: getRepositoryToken(Business),
          useValue: mockBusinessRepository,
        },
        { provide: getRepositoryToken(Reward), useValue: mockRewardRepository },
        { provide: getRepositoryToken(BusinessReward), useValue: {} },
        { provide: getRepositoryToken(BusinessCampaign), useValue: {} },
        { provide: getRepositoryToken(PointHistory), useValue: {} },
        { provide: getRepositoryToken(Participant), useValue: {} },
        { provide: getRepositoryToken(Staff), useValue: {} },
        { provide: getRepositoryToken(WishlistAggregate), useValue: {} },
        { provide: getRepositoryToken(WishlistItem), useValue: {} },
        { provide: getRepositoryToken(Plan), useValue: mockPlanRepository },
        {
          provide: getRepositoryToken(PlanVariant),
          useValue: mockPlanVariantRepository,
        },
        {
          provide: getRepositoryToken(AccessPassPlan),
          useValue: mockAccessPassPlanRepository,
        },
        {
          provide: getRepositoryToken(ParticipantCampaignBalance),
          useValue: {},
        },
        { provide: getRepositoryToken(PlanSubscription), useValue: {} },
        { provide: MailService, useValue: {} },
        { provide: TierProgressionService, useValue: {} },
        { provide: CapabilityService, useValue: {} },
        { provide: PartnerIssuanceMetricsService, useValue: {} },
      ],
    }).compile();

    service = module.get<CampaignService>(CampaignService);
    campaignRepository = module.get(getRepositoryToken(Campaign));
    planRepository = module.get(getRepositoryToken(Plan));
    rewardRepository = module.get(getRepositoryToken(Reward));
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("create (Admin)", () => {
    const adminUser = { id: "admin-id", role: Role.Admin } as any;
    const createDto: CreateCampaignAdminDto = {
      name: "Test Campaign",
      reward_ids: ["r1", "r2"],
      target_plan_ids: ["plan-id"],
    } as any;

    it("should create campaign successfully when rewards are within plan limit", async () => {
      const plan = {
        id: "plan-id",
        name: "Platinum Plan",
        variants: [
          {
            isActive: true,
            configuration: { quotas: { maxRewardsPerCampaign: 5 } },
          },
        ],
      };
      mockPlanRepository.find.mockResolvedValue([plan]);
      mockRewardRepository.findBy.mockResolvedValue([
        { id: "r1" },
        { id: "r2" },
      ]);

      const result = await service.create(createDto, adminUser);

      expect(mockPlanRepository.find).toHaveBeenCalledWith({
        where: { id: expect.anything() },
        relations: ["variants"],
      });
      expect(result).toHaveProperty("targetPlans", [plan]);
      expect(mockCampaignRepository.save).toHaveBeenCalled();
    });

    it("should throw BadRequestException when rewards exceed plan limit", async () => {
      const plan = {
        id: "plan-id",
        name: "Platinum Plan",
        variants: [
          {
            isActive: true,
            configuration: { quotas: { maxRewardsPerCampaign: 1 } },
          },
        ],
      };
      mockPlanRepository.find.mockResolvedValue([plan]);
      mockRewardRepository.findBy.mockResolvedValue([
        { id: "r1" },
        { id: "r2" },
      ]);

      await expect(service.create(createDto, adminUser)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should allow unlimited rewards if maxRewardsPerCampaign is -1", async () => {
      const plan = {
        id: "plan-id",
        name: "Gold Plan",
        variants: [
          {
            isActive: true,
            configuration: { quotas: { maxRewardsPerCampaign: -1 } },
          },
        ],
      };
      mockPlanRepository.find.mockResolvedValue([plan]);
      mockRewardRepository.findBy.mockResolvedValue([
        { id: "r1" },
        { id: "r2" },
      ]);

      const result = await service.create(createDto, adminUser);

      expect(result).toHaveProperty("targetPlans", [plan]);
      expect(mockCampaignRepository.save).toHaveBeenCalled();
    });

    it("should throw NotFoundException if target plan is not found", async () => {
      mockPlanRepository.find.mockResolvedValue([]);

      await expect(service.create(createDto, adminUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("should create campaign targeting specific plan variants", async () => {
      const plan = { id: "plan-id", name: "Bronze Plan" };
      const variant = {
        id: "variant-id",
        planId: "plan-id",
        plan,
        tierLevel: { name: "PRO" },
        isActive: true,
        configuration: { quotas: { maxRewardsPerCampaign: 5 } },
      };
      mockPlanVariantRepository.find.mockResolvedValue([variant]);
      mockRewardRepository.findBy.mockResolvedValue([
        { id: "r1" },
        { id: "r2" },
      ]);

      const dto = {
        name: "Variant Campaign",
        reward_ids: ["r1", "r2"],
        target_plan_variant_ids: ["variant-id"],
      } as any;

      const result = await service.create(dto, adminUser);

      expect(mockPlanVariantRepository.find).toHaveBeenCalledWith({
        where: { id: expect.anything() },
        relations: ["plan", "tierLevel"],
      });
      expect(result).toHaveProperty("targetPlanVariants", [variant]);
      expect(result).toHaveProperty("targetPlans", [plan]);
    });

    it("should validate reward limits against the selected variant", async () => {
      const plan = { id: "plan-id", name: "Bronze Plan" };
      const variant = {
        id: "variant-id",
        planId: "plan-id",
        plan,
        tierLevel: { name: "STANDARD" },
        isActive: true,
        configuration: { quotas: { maxRewardsPerCampaign: 1 } },
      };
      mockPlanVariantRepository.find.mockResolvedValue([variant]);
      mockRewardRepository.findBy.mockResolvedValue([
        { id: "r1" },
        { id: "r2" },
      ]);

      const dto = {
        name: "Variant Campaign",
        reward_ids: ["r1", "r2"],
        target_plan_variant_ids: ["variant-id"],
      } as any;

      await expect(service.create(dto, adminUser)).rejects.toThrow(
        /Bronze Plan Standard/,
      );
    });
  });
});
