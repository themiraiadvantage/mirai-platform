import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";
import { AuthGuard, AuthRequest } from "../auth/auth.guard";
import { StaffGuard } from "../auth/staff.guard";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { PrismaService } from "../database/prisma.service";

export class ActivityQuery {
  @IsOptional() @IsUUID() cursor?: string;
  @IsOptional() @IsIn(["10"]) limit?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(128)
  q?: string;
  @IsOptional()
  @IsIn([
    "AUTH",
    "STAFF",
    "SETTINGS",
    "ANNOUNCEMENTS",
    "PLOTS",
    "CO_OWNERSHIP",
    "PAYMENTS",
    "DOCUMENTS",
    "BUYERS",
  ])
  category?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}

@Controller("admin/activity")
@UseGuards(AuthGuard, StaffGuard)
export class ActivityController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async list(@Req() request: AuthRequest, @Query() query: ActivityQuery) {
    if (!resolveStaffPermissions(request.auth.user).includes("audit"))
      throw new ForbiddenException("You do not have access to activity history.");
    if (query.from && query.to && new Date(query.from) > new Date(query.to))
      throw new BadRequestException("The end date must be after the start date.");
    const where = {
      ...(query.category ? { category: query.category } : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
      ...(query.q
        ? {
            OR: ["actorName", "action", "targetLabel", "detail"].map((field) => ({
              [field]: { contains: query.q, mode: "insensitive" as const },
            })),
          }
        : {}),
    };
    const limit = query.limit ? Number(query.limit) : 50;
    const [rows, total] = await Promise.all([
      this.db.activityEvent.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
        select: {
          id: true,
          category: true,
          action: true,
          actorId: true,
          actorName: true,
          actorRole: true,
          targetLabel: true,
          detail: true,
          changes: true,
          createdAt: true,
        },
      }),
      this.db.activityEvent.count({ where }),
    ]);
    const shown = rows.slice(0, limit);
    const actorIds = [...new Set(shown.flatMap((row) => (row.actorId ? [row.actorId] : [])))];
    const actors = actorIds.length
      ? await this.db.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, email: true },
        })
      : [];
    const emails = new Map(actors.map((actor) => [actor.id, actor.email]));
    return {
      items: shown.map(({ actorId, ...row }) => ({
        ...row,
        actorEmail: actorId ? (emails.get(actorId) ?? null) : null,
      })),
      total,
      nextCursor: rows.length > limit ? rows[limit - 1].id : null,
    };
  }
}
