import { Controller, Get, Global, Module, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { MARKETS } from './markets';
import { Locale, PlacesService } from './places.service';

const LOCALES = ['ar', 'de', 'en'] as const;

class SuggestQuery {
  @IsString() @MaxLength(60) q!: string;
  @IsOptional() @IsIn(['SY', 'DE']) country?: 'SY' | 'DE';
  @IsOptional() @IsIn(LOCALES) locale?: Locale;
}

class LocaleQuery {
  @IsOptional() @IsIn(LOCALES) locale?: Locale;
}

@ApiTags('Places')
@Controller()
class PlacesController {
  constructor(private readonly places: PlacesService, private readonly prisma: PrismaService) {}

  @Get('markets')
  @ApiOperation({ summary: 'Supported listing markets (countries, currencies, required fields)' })
  markets() {
    return MARKETS.filter((m) => m.enabled);
  }

  @Get('places')
  @ApiOperation({ summary: 'Place suggestions while typing (any language), ranked by available listings' })
  async suggest(@Query() q: SuggestQuery) {
    return this.places.suggest(q.q, { country: q.country, locale: q.locale ?? 'de', counts: await this.counts() });
  }

  @Get('places/:key')
  @ApiOperation({ summary: 'Name and context of one place in the requested language' })
  async one(@Param('key') key: string, @Query() q: LocaleQuery) {
    if (!this.places.get(key)) throw new NotFoundException('Unknown place');
    return this.places.describe(key, q.locale ?? 'de', await this.counts());
  }

  /** Published listings per place key (region, city and district). */
  private async counts() {
    const now = new Date();
    const rows = await this.prisma.$queryRaw<{ key: string; n: bigint }[]>`
      SELECT k AS key, count(*)::bigint AS n FROM (
        SELECT unnest(ARRAY["regionKey", "cityKey", "districtKey"]) AS k FROM "Property"
        WHERE status = 'PUBLISHED' AND ("expiresAt" IS NULL OR "expiresAt" > ${now})
      ) t WHERE k IS NOT NULL GROUP BY k`;
    return new Map(rows.map((r) => [r.key, Number(r.n)]));
  }
}

@Global()
@Module({ providers: [PlacesService], controllers: [PlacesController], exports: [PlacesService] })
export class PlacesModule {}
