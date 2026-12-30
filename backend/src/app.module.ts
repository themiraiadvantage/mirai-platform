import { Controller, Get, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { PrismaService } from "./database/prisma.service";
import { MailService } from "./mail/mail.service";
import { AuthService } from "./auth/auth.service";
import { AuthController } from "./auth/auth.controller";
import { AuthGuard } from "./auth/auth.guard";
import { StaffGuard } from "./auth/staff.guard";
import { AdminAuthController } from "./auth/admin.controller";
import { StaffService } from "./auth/staff.service";
import { WorkspaceSettingsService } from "./auth/settings.service";
import { ActivityController } from "./activity/activity.controller";
import { PropertyService } from "./property/property.service";
import { FencingService } from "./property/fencing.service";
import { LandProgressController } from "./property/land-progress.controller";
import { FencingController, AdminFencingController } from "./property/fencing.controller";
import { BuyersService } from "./property/buyers.service";
import { AdminBuyersController, BuyerProfileController } from "./property/buyers.controller";
import { DocumentsService } from "./property/documents.service";
import {
  AdminDocumentsController,
  BuyerDocumentsController,
} from "./property/documents.controller";
import { SavedPlotsController, SavedPlotsService } from "./property/saved-plots.controller";
import { CloudinaryService } from "./property/cloudinary.service";
import { FlutterwaveService } from "./payments/flutterwave.service";
import { CatalogueAccessService, CatalogueAccessGuard } from "./payments/catalogue-access.service";
import {
  CatalogueAccessController,
  AdminCatalogueAccessController,
} from "./payments/catalogue-access.controller";
import { PurchaseService } from "./payments/purchase.service";
import { BuyerPaymentService } from "./payments/buyer-payment.service";
import { ManualPaymentService } from "./payments/manual-payment.service";
import { ManualPaymentController, AdminManualPaymentController } from "./payments/manual-payment.controller";
import {
  AdminBuyerPaymentsController,
  AdminPurchaseController,
  BuyerPaymentsController,
  PurchasesController,
  AdminStartPurchaseController,
} from "./payments/purchase.controller";
import {
  PublicPlotsController,
  AdminPlotsController,
  AdminCoOwnershipController,
  BuyerCoOwnershipController,
} from "./property/property.controller";
import { AnnouncementsService } from "./announcements/announcements.service";
import {
  AnnouncementsController,
  AnnouncementsGuard,
  BuyerNotificationsController,
} from "./announcements/announcements.controller";

@Controller("health")
class HealthController {
  constructor(private readonly db: PrismaService) {}
  @Get() async health() {
    await this.db.$queryRaw`SELECT 1`;
    return { status: "ok" };
  }
}
@Module({
  imports: [JwtModule.register({}), ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }])],
  controllers: [
    FencingController,
    LandProgressController,
    AdminFencingController,
    AdminBuyersController,
    BuyerProfileController,
    AdminDocumentsController,
    BuyerDocumentsController,
    SavedPlotsController,
    ManualPaymentController,
    AdminManualPaymentController,
    PurchasesController,
    AdminStartPurchaseController,
    AdminPurchaseController,
    BuyerPaymentsController,
    CatalogueAccessController,
    AdminCatalogueAccessController,
    AdminBuyerPaymentsController,
    AuthController,
    AdminAuthController,
    AnnouncementsController,
    BuyerNotificationsController,
    HealthController,
    ActivityController,
    PublicPlotsController,
    AdminPlotsController,
    AdminCoOwnershipController,
    BuyerCoOwnershipController,
  ],
  providers: [
    FencingService,
    BuyersService,
    DocumentsService,
    SavedPlotsService,
    FlutterwaveService,
    CatalogueAccessService,
    CatalogueAccessGuard,
    PurchaseService,
    BuyerPaymentService,
    ManualPaymentService,
    PrismaService,
    MailService,
    AuthService,
    AuthGuard,
    StaffGuard,
    StaffService,
    WorkspaceSettingsService,
    AnnouncementsService,
    AnnouncementsGuard,
    PropertyService,
    CloudinaryService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
