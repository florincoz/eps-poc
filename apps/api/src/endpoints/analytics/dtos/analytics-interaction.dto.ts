import { IsDateString, IsIn, IsOptional, IsUUID, Matches } from 'class-validator';

export class AnalyticsInteractionDto {
  @IsUUID('4')
  id!: string;

  @IsUUID()
  eventId!: string;

  @IsIn(['impression', 'click'])
  kind!: 'impression' | 'click';

  @IsOptional()
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  occurredAt?: string;
}
