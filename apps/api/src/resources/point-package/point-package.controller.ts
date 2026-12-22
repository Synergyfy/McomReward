import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Req,
} from "@nestjs/common";
import { PointPackageService } from "./point-package.service";
import { CreatePointPackageDto } from "./dto/create-point-package.dto";
import { UpdatePointPackageDto } from "./dto/update-point-package.dto";
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
  ApiResponse,
  ApiBody,
} from "@nestjs/swagger";
import { Roles } from "../../common/decorators/roles.decorator";
import { Role } from "../../common/role.enum";
import { ConfirmPointPurchaseDto } from "../business/dto/confirm-point-purchase.dto";
import { ConfirmPurchaseResponseDto } from "./dto/confirm-purchase-response.dto";
import { PlanSubscriptionService } from "../plans/services/plan-subscription.service";
import { Public } from "../../common/decorators/public.decorator";
import { SkipMembershipCheck } from "../../common/decorators/skip-membership-check.decorator";

@ApiTags("Point Packages")
@Controller("point-packages")
export class PointPackageController {
  constructor(
    private readonly pointPackageService: PointPackageService,
    private readonly planSubscriptionService: PlanSubscriptionService,
  ) {}

  @Post("admin")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Create a new point package (Admin)" })
  create(@Body() createPointPackageDto: CreatePointPackageDto) {
    return this.pointPackageService.create(createPointPackageDto);
  }

  @Get("all")
  @Public()
  @ApiOperation({ summary: "Get all point packages" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  findAll(@Query("page") page = 1, @Query("limit") limit = 10) {
    return this.pointPackageService.findAll(page, limit);
  }

  @Get("admin/:id")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get a point package by ID (Admin)" })
  findOne(@Param("id") id: string) {
    return this.pointPackageService.findOne(id);
  }

  @Patch("admin/:id")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update a point package (Admin)" })
  update(
    @Param("id") id: string,
    @Body() updatePointPackageDto: UpdatePointPackageDto,
  ) {
    return this.pointPackageService.update(id, updatePointPackageDto);
  }

  @Delete("admin/:id")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete a point package (Admin)" })
  remove(@Param("id") id: string) {
    return this.pointPackageService.remove(id);
  }

  // Business Endpoints

  @Get("business/available")
  @Roles(Role.Business)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Get available point packages for current business plan",
  })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  async getAvailablePackages(
    @Req() req,
    @Query("page") page = 1,
    @Query("limit") limit = 10,
  ) {
    const businessId = req.user.id;
    const subscription =
      await this.planSubscriptionService.findActiveSubscription(businessId);
    const planTargetId =
      subscription?.planVariant?.id ||
      subscription?.planVariant?.planId ||
      subscription?.planVariantId ||
      null;

    return this.pointPackageService.getAvailablePackagesForBusiness(
      businessId,
      planTargetId,
      page,
      limit,
    );
  }

  @Post("business/buy")
  @Roles(Role.Business)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Buy a point package" })
  async buyPackage(
    @Req() req,
    @Body() body: { packageId: string; provider: string },
  ) {
    return this.pointPackageService.buyPackage(
      req.user.id,
      body.packageId,
      body.provider,
    );
  }

  @Post("business/confirm-purchase")
  @Roles(Role.Business)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Confirm a point package purchase" })
  @ApiBody({ type: ConfirmPointPurchaseDto })
  @ApiResponse({
    status: 201,
    description: "Purchase confirmed successfully",
    type: ConfirmPurchaseResponseDto,
  })
  async confirmPurchase(
    @Req() req,
    @Body() body: ConfirmPointPurchaseDto,
  ): Promise<ConfirmPurchaseResponseDto> {
    return this.pointPackageService.confirmPurchase(
      req.user.id,
      body.transactionId,
      body.provider,
      body.checkoutId,
      body.chargeId,
    );
  }

  @Get("business/my-packages")
  @Roles(Role.Business)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get my purchased point packages" })
  async getMyPackages(@Req() req) {
    return this.pointPackageService.getMyPackages(req.user.id);
  }

  @Get("business/balance")
  @Roles(Role.Business)
  @SkipMembershipCheck()
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Get aggregate point balance from purchased packages",
  })
  @ApiResponse({
    status: 200,
    description: "Return total balance of active point packages.",
  })
  async getPointBalance(@Req() req) {
    return this.pointPackageService.getAggregateBalance(req.user.id);
  }

  @Get("plan/:planId")
  @Public()
  @ApiOperation({ summary: "Get point packages for a specific plan" })
  @ApiParam({ name: "planId", description: "The ID of the plan" })
  @ApiResponse({
    status: 200,
    description: "Return point packages for the plan.",
  })
  async getPointPackagesForPlan(@Param("planId") planId: string) {
    return this.pointPackageService.findByPlan(planId);
  }
}
