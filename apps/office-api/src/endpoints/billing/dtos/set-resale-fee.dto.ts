import { IsInt, Max, Min } from 'class-validator';

export class SetResaleFeeDto {
  @IsInt()
  @Min(0)
  @Max(10_000)
  rateBasisPoints!: number;
}
