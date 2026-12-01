import { IsBoolean, IsInt, IsOptional, Matches, Max, MaxLength, Min } from 'class-validator';

export class ProvisionVenueDto {
  @Matches(/^[A-Za-z0-9_-]+$/) @MaxLength(2048)
  coordinatorKey!: string;

  @IsOptional() @IsInt() @Min(0) @Max(2_147_483_647)
  sinceRevision?: number;

  @IsOptional() @IsBoolean()
  finalize?: boolean;
}
