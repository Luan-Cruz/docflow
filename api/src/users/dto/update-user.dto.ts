import {
  IsString,
  MinLength,
  Matches,
  IsEmail,
  IsBoolean,
  IsInt,
  Min,
  ValidateIf,
  IsArray,
  ArrayUnique,
} from 'class-validator';

export class UpdateUserDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(3)
  @Matches(/^\p{L}+(?:[ '-]\p{L}+)*$/u, { message: 'Informe um nome válido' })
  name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEmail()
  email?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(1)
  profileId?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  sectorIds?: number[];
}
