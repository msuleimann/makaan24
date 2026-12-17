import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { Auth } from '../auth/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

class AgencyDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) name: string;
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(200) legalName: string;
  @Transform(trim) @IsString() @MinLength(5) @MaxLength(300) address: string;
  @Transform(trim) @IsEmail() @MaxLength(254) email: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(200) registerInfo?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(40) vatId?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(400) licenseInfo?: string;
}

class MemberDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)) @IsEmail() email: string;
}

/**
 * Agencies (commercial advertisers). Their provider information is shown on their listings.
 * The "verified" badge is granted only by staff after a manual check – never for email confirmation alone.
 */
@Injectable()
export class AgenciesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async create(user: AuthUser, dto: AgencyDto) {
    if (!user.emailVerifiedAt) throw new ForbiddenException({ message: 'Please verify your email address first', code: 'EMAIL_NOT_VERIFIED' });
    if (await this.prisma.agencyMember.count({ where: { userId: user.id, role: 'OWNER' } })) throw new BadRequestException('You already own an agency');
    const agency = await this.prisma.$transaction(async (tx) => {
      const a = await tx.agency.create({ data: { ...dto, members: { create: { userId: user.id, role: 'OWNER' } } } });
      if (user.role === 'USER') await tx.user.update({ where: { id: user.id }, data: { role: 'AGENT' } });
      return a;
    });
    await this.audit.log({ actorId: user.id, action: 'agency.created', targetType: 'agency', targetId: agency.id });
    return agency;
  }

  mine(userId: string) {
    return this.prisma.agencyMember.findMany({
      where: { userId },
      include: { agency: { include: { members: { include: { user: { select: { id: true, name: true, email: true } } } } } } },
    });
  }

  private async assertOwner(userId: string, agencyId: string) {
    const m = await this.prisma.agencyMember.findUnique({ where: { agencyId_userId: { agencyId, userId } } });
    if (!m || m.role !== 'OWNER') throw new ForbiddenException('Only the agency owner can do this');
  }

  async update(user: AuthUser, id: string, dto: Partial<AgencyDto>) {
    await this.assertOwner(user.id, id);
    // Changing legal data requires a new verification.
    const agency = await this.prisma.agency.update({ where: { id }, data: { ...dto, verificationStatus: 'UNVERIFIED', verifiedAt: null } });
    await this.audit.log({ actorId: user.id, action: 'agency.updated', targetType: 'agency', targetId: id });
    return agency;
  }

  async requestVerification(user: AuthUser, id: string) {
    await this.assertOwner(user.id, id);
    return this.prisma.agency.update({ where: { id }, data: { verificationStatus: 'PENDING' } });
  }

  async addMember(user: AuthUser, id: string, email: string) {
    await this.assertOwner(user.id, id);
    const member = await this.prisma.user.findUnique({ where: { email }, select: { id: true, role: true, emailVerifiedAt: true } });
    // Same answer whether or not the account exists.
    if (!member || !member.emailVerifiedAt) throw new NotFoundException('No verified account with this email');
    await this.prisma.$transaction(async (tx) => {
      await tx.agencyMember.upsert({ where: { agencyId_userId: { agencyId: id, userId: member.id } }, create: { agencyId: id, userId: member.id }, update: {} });
      if (member.role === 'USER') await tx.user.update({ where: { id: member.id }, data: { role: 'AGENT' } });
    });
    await this.audit.log({ actorId: user.id, action: 'agency.member_added', targetType: 'agency', targetId: id, meta: { memberId: member.id } });
    return { success: true };
  }

  async removeMember(user: AuthUser, id: string, memberId: string) {
    await this.assertOwner(user.id, id);
    if (memberId === user.id) throw new BadRequestException('The owner cannot be removed');
    await this.prisma.agencyMember.deleteMany({ where: { agencyId: id, userId: memberId } });
    await this.audit.log({ actorId: user.id, action: 'agency.member_removed', targetType: 'agency', targetId: id, meta: { memberId } });
    return { success: true };
  }
}

@ApiTags('Agencies')
@Controller('agencies')
export class AgenciesController {
  constructor(private readonly agencies: AgenciesService) {}

  @Post()
  @Auth()
  create(@GetUser() user: AuthUser, @Body() dto: AgencyDto) {
    return this.agencies.create(user, dto);
  }

  @Get('mine')
  @Auth()
  mine(@GetUser('id') userId: string) {
    return this.agencies.mine(userId);
  }

  @Patch(':id')
  @Auth()
  update(@GetUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: AgencyDto) {
    return this.agencies.update(user, id, dto);
  }

  @Post(':id/verification')
  @Auth()
  @HttpCode(200)
  verify(@GetUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.agencies.requestVerification(user, id);
  }

  @Post(':id/members')
  @Auth()
  addMember(@GetUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: MemberDto) {
    return this.agencies.addMember(user, id, dto.email);
  }

  @Delete(':id/members/:userId')
  @Auth()
  removeMember(@GetUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Param('userId', new ParseUUIDPipe()) memberId: string) {
    return this.agencies.removeMember(user, id, memberId);
  }
}

@Module({ providers: [AgenciesService], controllers: [AgenciesController] })
export class AgenciesModule {}
