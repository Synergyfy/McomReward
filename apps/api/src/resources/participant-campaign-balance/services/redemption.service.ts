import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, DataSource, EntityManager } from "typeorm";
import { Staff } from "../../staff/entities/staff.entity";
import { Business } from "../../business/entities/business.entity";
import { Participant } from "../../participant/entities/participant.entity";
import { BusinessReward } from "../../rewards/entities/business-reward.entity";
import { ParticipantCampaignBalance } from "../entities/participant-campaign-balance.entity";
import { Campaign } from "../../campaign/entities/campaign.entity";
import { BusinessCampaign } from "../../campaign/entities/business-campaign.entity";
import { Reward } from "../../rewards/entities/reward.entity";
import {
  PointHistory,
  PointHistoryType,
} from "../entities/point-history.entity";
import { MailService } from "../../../mail/mail.service";
import { NotificationService } from "../../notification/notification.service";
import {
  NotificationType,
  NotificationRecipientType,
} from "../../notification/enums/notification-type.enum";
import { WalletService } from "../../wallet/wallet.service";
import { CentralIntegrationService } from "../../central-integration/central-integration.service";
import { RewardIssuance } from "../../partner-rewards/entities/reward-issuance.entity";
import { RewardIssuanceStatus } from "../../partner-rewards/enums/partner-reward.enums";
import { RewardFulfilmentService } from "../../reward-fulfilment/reward-fulfilment.service";
import {
  FulfilmentFundingSource,
  FulfilmentKind,
  FulfilmentProvider,
  FulfilmentStatus,
} from "../../reward-fulfilment/reward-fulfilment.enums";
import { nanoid } from "nanoid";
import { getParticipantLookupCandidates } from "../../../common/utils/phone.util";

@Injectable()
export class RedemptionService {
  constructor(
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,
    @InjectRepository(BusinessReward)
    private readonly businessRewardRepository: Repository<BusinessReward>,
    @InjectRepository(ParticipantCampaignBalance)
    private readonly participantCampaignBalanceRepository: Repository<ParticipantCampaignBalance>,
    @InjectRepository(Campaign)
    private readonly campaignRepository: Repository<Campaign>,
    @InjectRepository(PointHistory)
    private readonly pointHistoryRepository: Repository<PointHistory>,
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
    private readonly notificationService: NotificationService,
    private readonly walletService: WalletService,
    private readonly rewardFulfilmentService: RewardFulfilmentService,
    private readonly centralIntegration: CentralIntegrationService,
  ) {}

  private async findParticipantByIdentifier(identifier: string) {
    const candidates = getParticipantLookupCandidates(identifier);
    if (candidates.length === 0) return null;
    return this.participantRepository.findOne({
      where: candidates.flatMap((candidate) => [
        { uniqueCode: candidate },
        { phoneNumber: candidate },
      ]),
    });
  }

  // Helper to find performer (Staff or Business)
  private async findPerformer(id: string, type: "Staff" | "Business") {
    if (type === "Staff") {
      const staff = await this.staffRepository.findOne({
        where: { id },
        relations: ["business"],
      });
      if (!staff) throw new NotFoundException("Staff not found");
      return { staff, business: staff.business };
    } else {
      const business = await this.businessRepository.findOne({ where: { id } });
      if (!business) throw new NotFoundException("Business not found");
      return { staff: null, business };
    }
  }

  // Helper to find performer by unique code
  private async findPerformerByCode(code: string) {
    const staff = await this.staffRepository.findOne({
      where: { uniqueCode: code },
      relations: ["business"],
    });
    if (staff) return { staff, business: staff.business };

    const business = await this.businessRepository.findOne({
      where: { uniqueCode: code },
    });
    if (business) return { staff: null, business };

    throw new NotFoundException("Invalid staff or business code");
  }

  async redeemReward(
    performerId: string,
    performerType: "Staff" | "Business" | "Participant",
    participantId: string,
    rewardId: string,
    campaignId: string,
    redemptionCode?: string | null,
    sourceDescription?: string,
    redemptionMethod: "points" | "stamps" | "auto" = "auto",
    transactionManager?: EntityManager,
    idempotencyKey?: string,
  ): Promise<ParticipantCampaignBalance> {
    let redemptionIssuanceId: string | undefined;
    const notificationsToSend: Array<() => Promise<void>> = [];

    const execute = async (manager: any) => {
      // Idempotency Check
      if (idempotencyKey) {
        const existingHistory = await manager.findOne(PointHistory, {
          where: { actionKey: idempotencyKey },
        });

        if (existingHistory) {
          const balance = await manager.findOne(ParticipantCampaignBalance, {
            where: {
              participant: { id: participantId },
              businessCampaign: { id: campaignId },
            },
          });
          return balance;
        }
      }

      let staff: Staff | null = null;
      let business: Business | null = null;

      if (performerType === "Participant") {
        if (performerId !== participantId) {
          throw new BadRequestException(
            "You can only redeem rewards for yourself.",
          );
        }
      } else {
        const performer = await this.findPerformer(
          performerId,
          performerType as "Staff" | "Business",
        );
        staff = performer.staff;
        business = performer.business;
      }

      const participant = await manager.findOne(Participant, {
        where: { id: participantId },
      });
      if (!participant) {
        throw new NotFoundException("Participant not found");
      }

      // Ensure the participant is linked to an MCOM Central user so Mall can
      // discover their issuances by recipientMcomUserId.
      if (!participant.mcomUserId && participant.email) {
        try {
          const resolved = await this.centralIntegration.resolveRecipient({
            email: participant.email,
          });
          const centralId = resolved?.mcomUserId?.trim();
          if (centralId) {
            participant.mcomUserId = centralId;
            await manager.save(participant);
          }
        } catch {
          // Best-effort; email matching still keeps rewards reachable.
        }
      }

      let businessReward = await manager.findOne(BusinessReward, {
        where: { id: rewardId },
        relations: ["reward", "business"],
      });

      let reward: Reward | null = null;
      if (businessReward) {
        reward = businessReward.reward;
      } else {
        reward = await manager.findOne(Reward, { where: { id: rewardId } });
      }

      if (!businessReward && !reward) {
        throw new NotFoundException("Reward not found");
      }

      const businessCampaign = await manager.findOne(BusinessCampaign, {
        where: { id: campaignId },
        relations: [
          "business",
          "campaign",
          "campaign.rewards",
          "businessRewards",
        ],
      });

      if (!businessCampaign) {
        throw new NotFoundException("Business campaign not found");
      }

      if (!business) {
        business = businessCampaign.business;
      }

      if (
        !businessCampaign.business ||
        business.id !== businessCampaign.business.id
      ) {
        throw new BadRequestException(
          "This campaign does not belong to the performing business",
        );
      }

      if (businessCampaign.disabled) {
        throw new BadRequestException("Campaign is not active");
      }

      const campaignRewards = businessCampaign.campaign?.rewards ?? [];
      let isRewardInCampaign = false;
      if (businessReward) {
        isRewardInCampaign = businessCampaign.businessRewards?.some(
          (br) => br.id === businessReward.id,
        );
        if (!isRewardInCampaign && reward) {
          isRewardInCampaign = campaignRewards.some((r) => r.id === reward.id);
        }
      } else if (reward) {
        isRewardInCampaign = campaignRewards.some((r) => r.id === reward.id);
      }

      if (!isRewardInCampaign) {
        throw new BadRequestException(
          "Reward is not available in this campaign",
        );
      }

      if (!businessReward && reward) {
        businessReward = await manager.findOne(BusinessReward, {
          where: {
            reward: { id: reward.id },
            business: { id: business.id },
          },
        });
      }

      let pointsCost = 0;
      let stampsCost = 0;
      let resolvedMethod: "points" | "stamps" = "points";

      const canUseStamps =
        (businessReward?.is_stamps_enabled ||
          (!businessReward && reward?.is_stamps_enabled)) &&
        (businessReward?.stamps_required || reward?.max_stamps_required) > 0;

      const canUsePoints =
        (businessReward?.is_points_enabled ||
          (!businessReward && reward?.is_points_enabled)) &&
        (businessReward?.points_required !== null ||
          reward?.max_points !== null);

      // Pessimistic lock: concurrent redeems serialize here so two
      // requests cannot both pass the balance check on the same row.
      // Uses relation where (no raw column names) for naming-strategy safety.
      const participantCampaignBalance = await manager.findOne(
        ParticipantCampaignBalance,
        {
          where: {
            participant: { id: participantId },
            businessCampaign: { id: campaignId },
          },
          lock: { mode: "pessimistic_write" },
        },
      );

      if (!participantCampaignBalance) {
        throw new BadRequestException(
          "Participant is not enrolled in this campaign",
        );
      }

      if (redemptionMethod === "auto" || !redemptionMethod) {
        // Smart Selection: Prioritize stamps if sufficient
        const stpCost =
          (businessReward
            ? businessReward.stamps_required
            : reward?.max_stamps_required) || 0;
        const ptsCost =
          (businessReward
            ? businessReward.points_required
            : reward?.max_points) || 0;

        if (
          canUseStamps &&
          participantCampaignBalance.stamp_balance >= stpCost &&
          stpCost > 0
        ) {
          resolvedMethod = "stamps";
          stampsCost = stpCost;
        } else if (
          canUsePoints &&
          participantCampaignBalance.campaign_balance >= ptsCost
        ) {
          resolvedMethod = "points";
          pointsCost = ptsCost;
        } else {
          // If neither is sufficient, we pick one to throw a meaningful error
          if (canUseStamps && stpCost > 0) {
            throw new BadRequestException("Not enough stamps for redemption");
          } else if (canUsePoints) {
            throw new BadRequestException("Not enough points for redemption");
          } else {
            throw new BadRequestException(
              "No valid redemption method available for this reward",
            );
          }
        }
      } else if (redemptionMethod === "stamps") {
        resolvedMethod = "stamps";
        stampsCost =
          (businessReward
            ? businessReward.stamps_required
            : reward?.max_stamps_required) || 0;
        if (!canUseStamps) {
          throw new BadRequestException(
            "Stamp redemption is disabled for this reward",
          );
        }
        if (stampsCost <= 0) {
          throw new BadRequestException(
            "Stamp cost not configured for this reward",
          );
        }
        if (participantCampaignBalance.stamp_balance < stampsCost) {
          throw new BadRequestException("Not enough stamps");
        }
      } else {
        resolvedMethod = "points";
        pointsCost =
          (businessReward
            ? businessReward.points_required
            : reward?.max_points) || 0;
        if (!canUsePoints) {
          throw new BadRequestException(
            "Point redemption is disabled for this reward",
          );
        }
        if (participantCampaignBalance.campaign_balance < pointsCost) {
          throw new BadRequestException("Not enough points");
        }
      }

      if (businessReward) {
        // quantity 0/null means unlimited (same convention used by the
        // reward builder and public campaign listing).
        const isUnlimited =
          businessReward.quantity === null ||
          businessReward.quantity === undefined ||
          Number(businessReward.quantity) <= 0;

        if (!isUnlimited) {
          if (
            businessReward.remaining_quantity !== null &&
            businessReward.remaining_quantity !== undefined
          ) {
            if (businessReward.remaining_quantity <= 0) {
              throw new BadRequestException("Reward is out of stock");
            }
            // Atomic decrement: concurrent redeems cannot oversell stock.
            const stockResult = await manager
              .createQueryBuilder()
              .update(BusinessReward)
              .set({
                remaining_quantity: () => "remaining_quantity - 1",
              })
              .where("id = :id", { id: businessReward.id })
              .andWhere("remaining_quantity > 0")
              .execute();
            if (!stockResult.affected) {
              throw new BadRequestException("Reward is out of stock");
            }
            businessReward.remaining_quantity -= 1;
          } else {
            const pastRedemptions = await manager.count(PointHistory, {
              where: {
                business: { id: business.id },
                businessReward: { id: businessReward.id },
                type: PointHistoryType.REDEEM,
              },
            });
            const currentRemaining = businessReward.quantity - pastRedemptions;
            if (currentRemaining <= 0) {
              throw new BadRequestException("Reward is out of stock");
            }
            businessReward.remaining_quantity = currentRemaining - 1;
            await manager.save(BusinessReward, businessReward);
          }
        }
      }

      if (resolvedMethod === "points") {
        if (participantCampaignBalance.campaign_balance < pointsCost) {
          throw new BadRequestException("Not enough points");
        }
        participantCampaignBalance.campaign_balance -= pointsCost;
        participant.global_total_points -= pointsCost;
        businessCampaign.total_points_redeemed += pointsCost;

        if (businessCampaign.business) {
          businessCampaign.business.total_points_redeemed += pointsCost;
          await manager.save(businessCampaign.business);
        }
      } else if (resolvedMethod === "stamps") {
        if (participantCampaignBalance.stamp_balance < stampsCost) {
          throw new BadRequestException("Not enough stamps");
        }
        participantCampaignBalance.stamp_balance -= stampsCost;
      }

      const legacyMallKind = businessReward
        ? businessReward.mall_reward_type === "GIFT_CARD"
          ? FulfilmentKind.MALL_GIFT_CARD
          : businessReward.mall_reward_type === "COUPON"
            ? FulfilmentKind.MALL_COUPON
            : businessReward.mall_reward_type === "VOUCHER"
              ? FulfilmentKind.MALL_VOUCHER
              : null
        : null;
      const legacyMallEnabled = Boolean(
        businessReward &&
        !businessReward.fulfilment_provider &&
        businessReward.is_mall_integrated &&
        Number(businessReward.mall_reward_value) > 0,
      );
      const fulfilmentProvider: FulfilmentProvider | null =
        businessReward?.fulfilment_provider ||
        (legacyMallEnabled ? FulfilmentProvider.MALL : null) ||
        reward?.fulfilment_provider ||
        null;
      const fulfilmentKind: FulfilmentKind | null =
        businessReward?.fulfilment_kind ||
        (legacyMallEnabled ? legacyMallKind : null) ||
        reward?.fulfilment_kind ||
        null;
      const hasExternalFulfilment = Boolean(
        fulfilmentProvider &&
        fulfilmentProvider !== FulfilmentProvider.NONE &&
        fulfilmentKind,
      );
      const fulfilmentValue = businessReward
        ? Number(businessReward.mall_reward_value) ||
          Number(businessReward.fulfilment_config?.value?.amount) ||
          Number(reward?.value) ||
          0
        : Number(reward?.fulfilment_config?.value?.amount) ||
          Number(reward?.value) ||
          0;
      const fundingSource: FulfilmentFundingSource = businessReward
        ? businessReward.fulfilment_funding_source ||
          FulfilmentFundingSource.BUSINESS_WALLET
        : reward?.fulfilment_funding_source || FulfilmentFundingSource.PLATFORM;

      let voucherCode: string | undefined;
      if (
        hasExternalFulfilment &&
        fulfilmentProvider &&
        fulfilmentKind &&
        business
      ) {
        // Single external fulfilment path: create the issuance ledger row
        // inside the points transaction, then deliver through the provider
        // (MCOM Mall / Central) after commit. Every external reward therefore
        // appears in the customer's Partner Rewards page.
        const codeRequired =
          fulfilmentKind !== FulfilmentKind.MALL_DISCOUNT &&
          fulfilmentKind !== FulfilmentKind.CENTRAL_MEMBERSHIP;
        if (codeRequired) {
          voucherCode = `MCOM-${nanoid(10).toUpperCase()}`;
        }

        if (
          businessReward &&
          fundingSource !== FulfilmentFundingSource.PLATFORM &&
          fulfilmentValue > 0
        ) {
          await this.walletService.spend(
            business.id,
            fulfilmentValue,
            `Reward Redemption: ${businessReward.title || (reward ? reward.title : "Reward")} (Participant: ${participant.name})`,
            {
              category: "PURCHASE",
              ...(idempotencyKey
                ? {
                    idempotencyKey: `rewards-redeem-${idempotencyKey}`.slice(
                      0,
                      255,
                    ),
                  }
                : {}),
            },
          );
        }

        const issuance = manager.create(RewardIssuance, {
          reward: reward || null,
          business_reward_id: businessReward?.id || null,
          issuer_client_id: "mcom-rewards",
          external_ref: idempotencyKey || null,
          idempotency_key: idempotencyKey || `redemption-${nanoid(24)}`,
          recipient_email: participant.email,
          recipient_mcom_user_id: participant.mcomUserId || null,
          recipient_user_id: participant.id,
          recipient_user_type: "Participant",
          recipient_name: participant.name,
          recipient_resolved: true,
          code: voucherCode || null,
          status: RewardIssuanceStatus.ISSUED,
          reward_type: businessReward?.reward_type || reward?.reward_type,
          value: fulfilmentValue,
          quantity: 1,
          expires_at:
            businessReward?.expiry_datetime || reward?.expiry_datetime || null,
          fulfilment_provider: fulfilmentProvider,
          fulfilment_kind: fulfilmentKind,
          fulfilment_status: FulfilmentStatus.PENDING,
          metadata: {
            campaignId,
            businessId: business.id,
            businessName: business.name,
            redemptionMethod: resolvedMethod,
            pointHistoryIdempotencyKey: idempotencyKey || null,
            ...(businessReward
              ? {
                  businessReward: {
                    id: businessReward.id,
                    title: businessReward.title,
                    description: businessReward.description,
                    image: businessReward.image,
                  },
                }
              : {}),
          },
        });
        const savedIssuance = await manager.save(RewardIssuance, issuance);
        redemptionIssuanceId = savedIssuance.id;
      }

      let historyType = PointHistoryType.REDEEM;
      if (resolvedMethod === "stamps")
        historyType = PointHistoryType.STAMP_REDEEM;

      const pointHistory = this.pointHistoryRepository.create({
        type: historyType,
        points: pointsCost,
        stamps: stampsCost,
        participant,
        reward: reward,
        initiated_by_staff: staff,
        business: business,
        redemption_code: voucherCode || redemptionCode,
        description: sourceDescription,
        actionKey: idempotencyKey,
      });

      if (businessReward) {
        pointHistory.businessReward = businessReward;
      }

      pointHistory.businessCampaign = businessCampaign;
      if (businessCampaign.campaign) {
        pointHistory.campaign = businessCampaign.campaign;
      }

      await manager.save(participantCampaignBalance);
      await manager.save(participant);
      await manager.save(BusinessCampaign, businessCampaign);
      await manager.save(pointHistory);

      const rewardTitle = businessReward?.title || reward?.title || "Reward";

      notificationsToSend.push(async () => {
        try {
          await this.notificationService.create(
            "Reward Redeemed",
            `Participant ${participant.name} redeemed reward ${rewardTitle}.`,
            NotificationType.REWARD_REDEEMED,
            NotificationRecipientType.BUSINESS,
            business.id,
            campaignId,
          );
        } catch (e) {
          console.error(e);
        }
      });

      notificationsToSend.push(async () => {
        try {
          await this.notificationService.create(
            "Reward Redeemed",
            `You redeemed reward ${rewardTitle} at ${business.name}.`,
            NotificationType.REWARD_REDEEMED,
            NotificationRecipientType.USER,
            participant.id,
            campaignId,
          );
        } catch (e) {
          console.error(e);
        }
      });

      notificationsToSend.push(async () => {
        try {
          await this.mailService.sendRewardRedeemedEmail(
            participant.email,
            rewardTitle,
            resolvedMethod === "points" ? pointsCost : stampsCost,
            business.name,
            businessCampaign.name,
            resolvedMethod === "points"
              ? participantCampaignBalance.campaign_balance
              : participantCampaignBalance.stamp_balance,
            voucherCode,
          );
        } catch (error) {
          console.error(
            "Failed to send reward redeemed email to participant:",
            error,
          );
        }
      });

      if (businessCampaign.business) {
        notificationsToSend.push(async () => {
          try {
            await this.mailService.sendBusinessActivityEmail(
              businessCampaign.business.email,
              "REDEEM",
              resolvedMethod === "points" ? pointsCost : stampsCost,
              participant.name,
              staff ? staff.name : business.name,
              businessCampaign.name,
              sourceDescription || `Redeemed: ${rewardTitle}`,
            );
          } catch (error) {
            console.error(
              "Failed to send activity email to business owner:",
              error,
            );
          }
        });
      }

      return participantCampaignBalance;
    };

    const result = transactionManager
      ? await execute(transactionManager)
      : await this.dataSource.transaction(execute);

    // Run side effects after the transaction has committed. This avoids
    // deadlocks from notification inserts referencing rows still locked by
    // the redemption transaction, and keeps redemption responses fast.
    setImmediate(() => {
      void Promise.allSettled(notificationsToSend.map((fn) => fn()));
    });

    if (redemptionIssuanceId) {
      try {
        await this.rewardFulfilmentService.fulfil(redemptionIssuanceId);
      } catch (err) {
        // Delivery is retried by the fulfilment outbox; points redemption
        // must not fail because a provider is temporarily unavailable.
        console.error(
          `Fulfilment deferred for redemption issuance ${redemptionIssuanceId}:`,
          err,
        );
      }
    }

    return result;
  }

  // Method A: Staff/Business scans Participant to Redeem
  async redeemRewardByScan(
    performerId: string,
    performerType: "Staff" | "Business",
    participantCode: string,
    rewardId: string,
    campaignId: string,
    redemptionCode: string | null,
    redemptionMethod: "points" | "stamps" | "auto" = "auto",
    idempotencyKey?: string,
  ) {
    const participant = await this.findParticipantByIdentifier(participantCode);
    if (!participant) throw new NotFoundException("Participant not found");

    return this.redeemReward(
      performerId,
      performerType,
      participant.id,
      rewardId,
      campaignId,
      redemptionCode,
      "Redeemed by scan",
      redemptionMethod,
      undefined,
      idempotencyKey,
    );
  }

  // Method C: Dual Code Redemption
  async redeemRewardDualScan(
    staffOrBusinessCode: string,
    participantCode: string,
    rewardId: string,
    campaignId: string,
    redemptionCode: string | null,
    redemptionMethod: "points" | "stamps" | "auto" = "auto",
  ) {
    const { staff, business } =
      await this.findPerformerByCode(staffOrBusinessCode);
    const participant = await this.findParticipantByIdentifier(participantCode);
    if (!participant) throw new NotFoundException("Participant not found");

    const performerId = staff ? staff.id : business.id;
    const performerType = staff ? "Staff" : "Business";

    return this.redeemReward(
      performerId,
      performerType,
      participant.id,
      rewardId,
      campaignId,
      redemptionCode,
      "Redeemed by dual scan",
      redemptionMethod,
    );
  }
}
