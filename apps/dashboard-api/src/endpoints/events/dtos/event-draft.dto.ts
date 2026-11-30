import { OmitType, PartialType } from '@nestjs/mapped-types';
import { IsISO8601, IsOptional, Matches } from 'class-validator';
import { CreateEventDto } from './create-event.dto';

const localDateTime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;

export class EventDraftDto extends PartialType(OmitType(CreateEventDto, ['startsAt', 'endsAt'])) {
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(localDateTime)
  startsAt?: string;

  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(localDateTime)
  endsAt?: string;
}
