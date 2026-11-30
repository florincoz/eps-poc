import { PartialType } from '@nestjs/mapped-types';
import { AddEventImageDto } from './add-event-image.dto';

export class UpdateEventImageDto extends PartialType(AddEventImageDto, {
  skipNullProperties: false,
}) {}
