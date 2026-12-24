import { Test, TestingModule } from "@nestjs/testing";
import { PointEarningService } from "./point-earning.service";
import { getRepositoryToken } from "@nestjs/typeorm";
import { Staff } from "../../staff/entities/staff.entity";
import { Participant } from "../../participant/entities/participant.entity";
import { ParticipantCampaignBalance } from "../entities/participant-campaign-balance.entity";
import { Campaign } from "../../campaign/entities/campaign.entity";
import { PointHistory } from "../entities/point-history.entity";
import { DataSource } from "typeorm";
import { ForbiddenException } from "@nestjs/common";
import { Business } from "../../business/entities/business.entity";
import { BusinessCampaign } from "../../campaign/entities/business-campaign.entity";
import { CampaignRewardMode } from "../../campaign/entities/campaign-enums";
import {
  CapabilityService,
  ActionType,
} from "../../capability/capability.service";
import { MailService } from "../../../mail/mail.service";
import { TierProgressionService } from "../../tier-progression/tier-progression.service";
import { PlanSubscriptionService } from "../../plans/services/plan-subscription.service";
import { PointPackageService } from "../../point-package/point-package.service";
import { StampPackageService } from "../../stamp/services/stamp-package.service";
import { NotificationService } from "../../notification/notification.service";

describe("PointEarningService", () => {
  let service: PointEarningService;

  const business = {
    id: "business-id",
    name: "Business",
    email: "business@example.com",
    extraPoints: 0,
    isSuperBusiness: false,
    total_points_earned: 0,
  };

  const staff = {
    id: "staff-id",
    name: "Staff",
    business,
  } as unknown as Staff;

  const participant = {
    id: "participant-id",
    name: "Participant",
    email: "participant@example.com",
    global_total_points: 0,
  } as Participant;

  const mockStaffRepository = { findOne: jest.fn() };
  const mockBusinessRepository = { findOne: jest.fn() };
  const mockParticipantRepository = { findOne: jest.fn() };
  const mockParticipantCampaignBalanceRepository = {
    create: jest.fn(),
    findOne: jest.fn(),
  };
  const mockCampaignRepository = { findOne: jest.fn() };
  const mockBusinessCampaignRepository = { findOne: jest.fn() };
  const mockPointHistoryRepository = {
    create: jest.fn(),
    count: jest.fn().mockResolvedValue(0),
  };
  const mockDataSource = { transaction: jest.fn() };
  const mockMailService = {
    sendPointsEarnedEmail: jest.fn(),
    sendBusinessActivityEmail: jest.fn(),
    sendStampEarnedEmail: jest.fn(),
  };
  const mockCapabilityService = {
    checkPermission: jest.fn(),
    getEffectiveConfiguration: jest.fn(),
  };
  const mockTierProgressionService = { checkAndPromote: jest.fn() };
  const mockPlanSubscriptionService = { findActiveSubscription: jest.fn() };
  const mockPointPackageService = { deductPoints: jest.fn() };
  const mockStampPackageService = { deductStamps: jest.fn() };
  const mockNotificationService = { create: jest.fn() };

  const makeCampaign = (overrides: Record<string, unknown> = {}) =>
    ({
      id: "campaign-id",
      name: "Summer Sale",
      business,
      campaign: { id: "template-campaign-id" },
      reward_mode: CampaignRewardMode.POINTS,
      businessRewards: [],
      regular_points_threshold: 0,
      total_points_earned: 0,
      ...overrides,
    }) as unknown as BusinessCampaign;

  const makeManager = (options: {
    campaign?: BusinessCampaign;
    rawTotals?: string[];
    existingBalance?: ParticipantCampaignBalance | null;
  }) => {
    const campaign = options.campaign ?? makeCampaign();
    const totals = [...(options.rawTotals ?? [])];
    const manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown) => {
        if (entity === BusinessCampaign) return campaign;
        if (entity === Participant) return participant;
        if (entity === ParticipantCampaignBalance) {
          return options.existingBalance ?? null;
        }
        return null;
      }),
      create: jest
        .fn()
        .mockImplementation((_entity: unknown, data: object) => ({
          ...data,
        })),
      save: jest.fn().mockImplementation(async (...args: unknown[]) => {
        return args.length > 1 ? args[1] : args[0];
      }),
      createQueryBuilder: jest.fn().mockImplementation(() => {
        const builder = {
          where: jest.fn(),
          andWhere: jest.fn(),
          select: jest.fn(),
          getRawOne: jest.fn().mockResolvedValue({
            total: totals.length > 0 ? totals.shift() : "0",
          }),
        };
        builder.where.mockReturnValue(builder);
        builder.andWhere.mockReturnValue(builder);
        builder.select.mockReturnValue(builder);
        return builder;
      }),
    };
    return manager;
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockStaffRepository.findOne.mockResolvedValue(staff);
    mockCapabilityService.checkPermission.mockResolvedValue(undefined);
    mockCapabilityService.getEffectiveConfiguration.mockResolvedValue({
      quotas: {
        monthlyPointsAllowance: 1000,
        monthlyStampsAllowance: 1000,
      },
    });
    mockParticipantCampaignBalanceRepository.create.mockImplementation(
      (data: object) => ({
        ...data,
        campaign_balance: 0,
        stamp_balance: 0,
      }),
    );
    mockPointHistoryRepository.create.mockImplementation((data: object) => ({
      ...data,
    }));
    mockNotificationService.create.mockResolvedValue(undefined);
    mockMailService.sendPointsEarnedEmail.mockResolvedValue(undefined);
    mockMailService.sendBusinessActivityEmail.mockResolvedValue(undefined);
    mockMailService.sendStampEarnedEmail.mockResolvedValue(undefined);
    mockTierProgressionService.checkAndPromote.mockResolvedValue(undefined);
    mockPointPackageService.deductPoints.mockResolvedValue(undefined);
    mockStampPackageService.deductStamps.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PointEarningService,
        { provide: getRepositoryToken(Staff), useValue: mockStaffRepository },
        {
          provide: getRepositoryToken(Business),
          useValue: mockBusinessRepository,
        },
        {
          provide: getRepositoryToken(Participant),
          useValue: mockParticipantRepository,
        },
        {
          provide: getRepositoryToken(ParticipantCampaignBalance),
          useValue: mockParticipantCampaignBalanceRepository,
        },
        {
          provide: getRepositoryToken(Campaign),
          useValue: mockCampaignRepository,
        },
        {
          provide: getRepositoryToken(BusinessCampaign),
          useValue: mockBusinessCampaignRepository,
        },
        {
          provide: getRepositoryToken(PointHistory),
          useValue: mockPointHistoryRepository,
        },
        { provide: DataSource, useValue: mockDataSource },
        { provide: MailService, useValue: mockMailService },
        { provide: CapabilityService, useValue: mockCapabilityService },
        {
          provide: TierProgressionService,
          useValue: mockTierProgressionService,
        },
        {
          provide: PlanSubscriptionService,
          useValue: mockPlanSubscriptionService,
        },
        { provide: PointPackageService, useValue: mockPointPackageService },
        { provide: StampPackageService, useValue: mockStampPackageService },
        {
          provide: NotificationService,
          useValue: mockNotificationService,
        },
      ],
    }).compile();

    service = module.get<PointEarningService>(PointEarningService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("awardPoints", () => {
    it("awards points when the campaign threshold is 0 and allowance remains", async () => {
      const manager = makeManager({
        campaign: makeCampaign({ regular_points_threshold: 0 }),
      });
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await service.awardPoints(
        "staff-id",
        "Staff",
        "participant-id",
        "campaign-id",
        50,
      );

      expect(mockCapabilityService.checkPermission).toHaveBeenCalledWith(
        "business-id",
        ActionType.AWARD_POINTS,
        { points: 50 },
      );
      expect(mockPointPackageService.deductPoints).not.toHaveBeenCalled();
      expect(manager.save).toHaveBeenCalled();
    });

    it("does not block awarding when the campaign threshold total is reached", async () => {
      const manager = makeManager({
        campaign: makeCampaign({
          regular_points_threshold: 100,
          total_points_earned: 100,
        }),
      });
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await expect(
        service.awardPoints(
          "staff-id",
          "Staff",
          "participant-id",
          "campaign-id",
          50,
        ),
      ).resolves.toBeDefined();
    });

    it("draws from add-on point packages when monthly allowance is exhausted", async () => {
      const manager = makeManager({ rawTotals: ["1000"] });
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await service.awardPoints(
        "staff-id",
        "Staff",
        "participant-id",
        "campaign-id",
        50,
      );

      expect(mockPointPackageService.deductPoints).toHaveBeenCalledWith(
        "business-id",
        50,
        manager,
      );
    });

    it("draws only the deficit above remaining monthly allowance from packages", async () => {
      const manager = makeManager({ rawTotals: ["960"] });
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await service.awardPoints(
        "staff-id",
        "Staff",
        "participant-id",
        "campaign-id",
        50,
      );

      expect(mockPointPackageService.deductPoints).toHaveBeenCalledWith(
        "business-id",
        10,
        manager,
      );
    });

    it("propagates capability failures when balance is insufficient", async () => {
      mockCapabilityService.checkPermission.mockRejectedValue(
        new ForbiddenException(
          "You have reached your monthly points allowance",
        ),
      );
      const manager = makeManager({});
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await expect(
        service.awardPoints(
          "staff-id",
          "Staff",
          "participant-id",
          "campaign-id",
          50,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("awardStamps", () => {
    it("awards stamps within monthly allowance without touching packages", async () => {
      const manager = makeManager({
        campaign: makeCampaign({ reward_mode: CampaignRewardMode.STAMPS }),
        rawTotals: ["0", "0"],
      });
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await service.awardStamps(
        "staff-id",
        "Staff",
        "participant-id",
        "campaign-id",
        5,
      );

      expect(mockCapabilityService.checkPermission).toHaveBeenCalledWith(
        "business-id",
        ActionType.AWARD_STAMPS,
        { stamps: 5 },
      );
      expect(mockStampPackageService.deductStamps).not.toHaveBeenCalled();
      expect(manager.save).toHaveBeenCalled();
    });

    it("draws the deficit from stamp packages when allowance is exhausted", async () => {
      const manager = makeManager({
        campaign: makeCampaign({ reward_mode: CampaignRewardMode.STAMPS }),
        rawTotals: ["100", "0"],
      });
      mockCapabilityService.getEffectiveConfiguration.mockResolvedValue({
        quotas: { monthlyPointsAllowance: 1000, monthlyStampsAllowance: 100 },
      });
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await service.awardStamps(
        "staff-id",
        "Staff",
        "participant-id",
        "campaign-id",
        10,
      );

      expect(mockStampPackageService.deductStamps).toHaveBeenCalledWith(
        "business-id",
        10,
        manager,
        expect.objectContaining({
          participantId: "participant-id",
          businessCampaignId: "campaign-id",
        }),
      );
    });

    it("uses remaining plan allowance before drawing the rest from packages", async () => {
      const manager = makeManager({
        campaign: makeCampaign({ reward_mode: CampaignRewardMode.STAMPS }),
        rawTotals: ["105", "10"],
      });
      mockCapabilityService.getEffectiveConfiguration.mockResolvedValue({
        quotas: { monthlyPointsAllowance: 1000, monthlyStampsAllowance: 100 },
      });
      mockDataSource.transaction.mockImplementation(async (callback) =>
        callback(manager),
      );

      await service.awardStamps(
        "staff-id",
        "Staff",
        "participant-id",
        "campaign-id",
        10,
      );

      expect(mockStampPackageService.deductStamps).toHaveBeenCalledWith(
        "business-id",
        5,
        manager,
        expect.objectContaining({ businessCampaignId: "campaign-id" }),
      );
    });
  });
});
