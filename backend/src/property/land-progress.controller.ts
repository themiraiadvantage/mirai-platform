import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, Res, UseGuards, ForbiddenException, NotFoundException, BadRequestException } from "@nestjs/common";
import type { Response } from "express";
import { z } from "zod";
import { AuthGuard, AuthRequest } from "../auth/auth.guard";
import { StaffGuard } from "../auth/staff.guard";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { PrismaService } from "../database/prisma.service";
import { parse } from "./property.validation";
import { validateAssetBytes } from "./asset-bytes";
import { isDroneVideoUrl } from "./drone-footage";

const input = z.object({
  milestone: z.string().trim().min(3).max(100),
  description: z.string().trim().min(5).max(3000),
  videoUrl: z.string().max(1000).refine(isDroneVideoUrl).optional(),
  photo: z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"]), base64: z.string().max(7000000) }).optional(),
}).strict();
const fields = { id: true, milestone: true, description: true, videoUrl: true, photoMime: true, createdAt: true } as const;

@Controller()
@UseGuards(AuthGuard)
export class LandProgressController {
  constructor(private readonly db: PrismaService) {}
  private async staff(id: string) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id } });
    if (!resolveStaffPermissions(user).includes("purchases")) throw new ForbiddenException();
  }
  @Get("purchases/:code/progress") async customer(@Req() req: AuthRequest, @Param("code") code: string) {
    const purchase = await this.db.plotPurchase.findFirst({ where: { userId: req.auth.user.id, plot: { code } } });
    if (!purchase) throw new NotFoundException();
    return this.db.landProgress.findMany({ where: { purchaseId: purchase.id }, select: fields, orderBy: { createdAt: "desc" } });
  }
  @Get("admin/land-progress/reminders") @UseGuards(StaffGuard)
  async reminders(@Req() req: AuthRequest) {
    await this.staff(req.auth.user.id);
    const cutoff = new Date(Date.now() - 7 * 86400000);
    const rows = await this.db.plotPurchase.findMany({
      where: { allocatedAt: null, createdAt: { lte: cutoff }, progress: { none: {
        createdAt: { gt: cutoff }, OR: [{ photoMime: { not: null } }, { videoUrl: { not: null } }],
      } } },
      select: { id: true, plot: { select: { code: true, title: true } } },
      take: 100,
    });
    return rows.map((r) => ({ purchaseId: r.id, recordId: r.id, ...r.plot }));
  }
  @Get("admin/land-progress/:id") @UseGuards(StaffGuard)
  async list(@Req() req: AuthRequest, @Param("id", ParseUUIDPipe) id: string) {
    await this.staff(req.auth.user.id);
    return this.db.landProgress.findMany({ where: { purchaseId: id }, select: fields, orderBy: { createdAt: "desc" } });
  }
  @Post("admin/land-progress/:id") @UseGuards(StaffGuard)
  async publish(@Req() req: AuthRequest, @Param("id", ParseUUIDPipe) id: string, @Body() body: unknown) {
    await this.staff(req.auth.user.id);
    const data = parse(input, body);
    let photo: Buffer | null = null;
    if (data.photo?.mime.startsWith("video/")) {
      photo = Buffer.from(data.photo.base64, "base64");
      const valid = data.photo.mime === "video/mp4"
        ? photo.subarray(4, 8).toString() === "ftyp"
        : photo.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
      if (!valid || photo.length > 5 * 1024 * 1024 || photo.toString("base64") !== data.photo.base64)
        throw new BadRequestException("Use a valid video up to 5 MB.");
    } else if (data.photo) photo = validateAssetBytes({ ...data.photo, kind: "PHOTO" });
    return this.db.$transaction(async (tx) => {
      const purchase = await tx.plotPurchase.findUnique({ where: { id }, include: { plot: true } });
      if (!purchase) throw new NotFoundException();
      const update = await tx.landProgress.create({ data: {
        purchaseId: id, milestone: data.milestone, description: data.description,
        videoUrl: data.videoUrl, photo: photo ? new Uint8Array(photo) : null, photoMime: data.photo?.mime,
      }, select: fields });
      await tx.buyerNotification.create({ data: {
        userId: purchase.userId, title: `Land update: ${data.milestone}`,
        body: `${purchase.plot.code}: ${data.description.slice(0, 300)}`,
        href: `/dashboard/plots/${purchase.plot.code}`,
      } });
      return update;
    });
  }
  @Get("land-progress/media/:id") async media(@Req() req: AuthRequest, @Param("id", ParseUUIDPipe) id: string, @Res() res: Response) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id: req.auth.user.id } });
    const row = await this.db.landProgress.findFirst({ where: {
      id, ...(resolveStaffPermissions(user).includes("purchases") ? {} : { purchase: { userId: user.id } }),
    } });
    if (!row?.photo || !row.photoMime) throw new NotFoundException();
    res.type(row.photoMime).send(Buffer.from(row.photo));
  }
}
