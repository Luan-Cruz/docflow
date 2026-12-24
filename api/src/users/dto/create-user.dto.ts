import { IsString, IsNotEmpty, MinLength, Matches } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @Matches(/^\p{L}+(?:[ '-]\p{L}+)*$/u, {
    message: 'Informe um nome válido',
  })
  name: string;
}
