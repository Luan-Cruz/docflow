import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsString,
  Min,
  MinLength,
  MaxLength,
  ValidateNested,
  ArrayUnique,
  IsOptional,
  Matches,
} from 'class-validator';

export class ProfilePermissionDto {
  @IsInt()
  @Min(1)
  screenId: number;

  @IsBoolean()
  canView: boolean;

  @IsBoolean()
  canCreate: boolean;

  @IsBoolean()
  canEdit: boolean;

  @IsBoolean()
  canDelete: boolean;
}

export class SaveProfileDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  @Matches(/\S/)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsArray()
  @ArrayUnique((item: ProfilePermissionDto) => item?.screenId)
  @ValidateNested({ each: true })
  @Type(() => ProfilePermissionDto)
  permissions: ProfilePermissionDto[];
}
