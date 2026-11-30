import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID, ValidateNested } from 'class-validator';
import { AnalyticsInteractionDto } from './analytics-interaction.dto';

export class AnalyticsBatchDto {
  @IsUUID('4')
  sessionId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AnalyticsInteractionDto)
  interactions!: AnalyticsInteractionDto[];
}
