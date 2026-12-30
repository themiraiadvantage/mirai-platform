import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard, AuthRequest } from "../auth/auth.guard";
import { StaffGuard } from "../auth/staff.guard";
import { BuyerPaymentService } from "./buyer-payment.service";
import { PurchaseService } from "./purchase.service";
import { pageInput, parse } from "../property/property.validation";

@Controller("purchases")
@UseGuards(AuthGuard)
export class PurchasesController {
  constructor(private readonly purchases: PurchaseService) {}
  @Get() list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.purchases.list(req.auth.user.id, parse(pageInput, query).cursor);
  }
  @Get(":code") detail(@Req() req: AuthRequest, @Param("code") code: string) {
    return this.purchases.detail(req.auth.user.id, code);
  }
}

@Controller("admin/purchases")
@UseGuards(AuthGuard, StaffGuard)
export class AdminStartPurchaseController {
  constructor(private readonly purchases: PurchaseService) {}
  @Get() list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.purchases.adminList(req.auth.user.id, parse(pageInput, query).cursor);
  }
  @Post() start(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.purchases.start(req.auth.user.id, body);
  }
}

@Controller("admin/purchases/:id/schedule")
@UseGuards(AuthGuard, StaffGuard)
export class AdminPurchaseController {
  constructor(private readonly purchases: PurchaseService) {}
  @Get() detail(@Req() req: AuthRequest, @Param("id", ParseUUIDPipe) id: string) {
    return this.purchases.staffDetail(req.auth.user.id, id);
  }
  @Post() issue(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.purchases.issue(req.auth.user.id, id, body);
  }
  @Post("allocation") allocate(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.purchases.allocate(req.auth.user.id, id, body);
  }
}

@Controller("buyer-payments")
@UseGuards(AuthGuard)
export class BuyerPaymentsController {
  constructor(private readonly payments: BuyerPaymentService) {}
  @Get() list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.payments.list(req.auth.user.id, parse(pageInput, query).cursor);
  }
  @Post("verify") verify(@Req() req: AuthRequest, @Body("reference") reference: unknown) {
    return this.payments.verify(req.auth.user.id, reference);
  }
}

@Controller("admin/buyer-payments")
@UseGuards(AuthGuard, StaffGuard)
export class AdminBuyerPaymentsController {
  constructor(private readonly payments: BuyerPaymentService) {}
  @Get() list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.payments.list(req.auth.user.id, parse(pageInput, query).cursor, true);
  }
  @Post("verify") verify(@Req() req: AuthRequest, @Body("reference") reference: unknown) {
    return this.payments.verify(req.auth.user.id, reference, true);
  }
}
