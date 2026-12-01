import { Matches, MaxLength } from 'class-validator';

export class SyncGateScansDto {
  @Matches(/^[A-Za-z0-9_-]+$/) @MaxLength(90000)
  payload!: string;

  @Matches(/^[A-Za-z0-9_-]+$/) @MaxLength(1024)
  signature!: string;
}
