import {
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class ReceiveDocumentDto {
  @IsInt()
  @Min(0)
  @Max(2147483646)
  version: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
